import { Router } from 'express';
import Booking from '../models/Booking.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { cancelTickets } from '../services/bookingService.js';
const router = Router();
router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ user_id: req.user.id }).populate('event_id').sort({ booked_at: -1 });
  res.json({ bookings: bookings.map((booking) => ({ ...booking.toObject(), events: booking.event_id, event_id: booking.event_id?._id })) });
}));
router.post('/:id/cancel', requireAuth, asyncHandler(async (req, res) => {
  const booking = await cancelTickets({ bookingId: req.params.id, userId: req.user.id });
  res.json({ booking });
}));
export default router;
