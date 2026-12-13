import mongoose from 'mongoose';
import Event from '../models/Event.js';
import Booking from '../models/Booking.js';

export async function bookTickets({ eventId, userId, tickets }) {
  if (!Number.isInteger(tickets) || tickets < 1) { const e = new Error('Ticket quantity must be a whole number of at least 1'); e.status = 400; throw e; }
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const event = await Event.findOneAndUpdate(
        { _id: eventId, deleted_at: null, starts_at: { $gt: new Date() }, seats_available: { $gte: tickets } },
        { $inc: { seats_available: -tickets } }, { new: true, session }
      );
      if (!event) {
        const existing = await Event.findById(eventId).session(session);
        const error = new Error(!existing || existing.deleted_at ? 'Event not found' : existing.starts_at <= new Date() ? 'This event has already started' : 'Not enough seats available');
        error.status = !existing ? 404 : 409; throw error;
      }
      [booking] = await Booking.create([{ user_id: userId, event_id: event._id, tickets, ticket_price_at_booking: event.ticket_price, total_price: event.ticket_price * tickets }], { session });
    });
    return booking;
  } finally { await session.endSession(); }
}

export async function cancelTickets({ bookingId, userId }) {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findOne({ _id: bookingId, user_id: userId }).session(session);
      if (!booking) { const e = new Error('Booking not found'); e.status = 404; throw e; }
      if (booking.status !== 'confirmed') { const e = new Error('Booking is already cancelled'); e.status = 409; throw e; }
      const event = await Event.findById(booking.event_id).session(session);
      if (!event || event.starts_at <= new Date()) { const e = new Error('Bookings cannot be cancelled after the event starts'); e.status = 409; throw e; }
      booking.status = 'cancelled'; await booking.save({ session });
      await Event.updateOne({ _id: event._id }, { $inc: { seats_available: booking.tickets } }, { session });
      result = booking;
    });
    return result;
  } finally { await session.endSession(); }
}
