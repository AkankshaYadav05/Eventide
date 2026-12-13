import { Router } from 'express';
import Event from '../models/Event.js';
import Booking from '../models/Booking.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { bookTickets } from '../services/bookingService.js';
const router = Router();
const eventFields = ['event_code','name','venue','category','starts_at','ticket_price','total_seats','seats_available','description','visual_key'];
const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cleanPayload = (body) => Object.fromEntries(eventFields.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));
router.get('/', asyncHandler(async (req, res) => {
  const now = new Date();
  const events = await Event.find({ deleted_at: null, starts_at: { $gt: now } }).sort({ starts_at: 1 }).limit(Math.min(Number(req.query.limit) || 100, 200));
  res.json({ events });
}));
router.get('/search', asyncHandler(async (req, res) => {
  const { q, name, venue, category, startDate, endDate, minPrice, maxPrice } = req.query;
  const filter = { deleted_at: null, starts_at: { $gt: new Date() } };
  if (category && category !== 'all') filter.category = category;
  if (name || venue || q) filter.$or = [name || q ? { name: { $regex: escapeRegex(name || q), $options: 'i' } } : null, venue || q ? { venue: { $regex: escapeRegex(venue || q), $options: 'i' } } : null].filter(Boolean);
  if (startDate || endDate) filter.starts_at = { $gt: new Date(), ...(startDate ? { $gte: new Date(startDate) } : {}), ...(endDate ? { $lte: new Date(`${endDate}T23:59:59.999Z`) } : {}) };
  if (minPrice !== undefined || maxPrice !== undefined) filter.ticket_price = { ...(minPrice !== undefined && minPrice !== '' ? { $gte: Number(minPrice) } : {}), ...(maxPrice !== undefined && maxPrice !== '' ? { $lte: Number(maxPrice) } : {}) };
  const events = await Event.find(filter).sort({ starts_at: 1 }).limit(200);
  res.json({ events });
}));
router.post('/', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const event = await Event.create(cleanPayload(req.body));
  res.status(201).json({ event });
}));
router.put('/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const payload = cleanPayload(req.body);
  const event = await Event.findOneAndUpdate({ _id: req.params.id, deleted_at: null }, payload, { new: true, runValidators: true });
  if (!event) return res.status(404).json({ message: 'Event not found' });
  res.json({ event });
}));
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const confirmed = await Booking.exists({ event_id: req.params.id, status: 'confirmed' });
  if (confirmed) return res.status(409).json({ message: 'Cannot delete an event with confirmed bookings' });
  const event = await Event.findOneAndUpdate({ _id: req.params.id, deleted_at: null }, { deleted_at: new Date() }, { new: true });
  if (!event) return res.status(404).json({ message: 'Event not found' });
  res.json({ message: 'Event archived' });
}));
router.post('/:id/add-seats', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const seats = Number(req.body.seats);
  if (!Number.isInteger(seats) || seats < 1) return res.status(400).json({ message: 'Seats must be a whole number of at least 1' });
  const event = await Event.findOneAndUpdate({ _id: req.params.id, deleted_at: null }, { $inc: { total_seats: seats, seats_available: seats } }, { new: true, runValidators: true });
  if (!event) return res.status(404).json({ message: 'Event not found' });
  res.json({ event });
}));
router.post('/:id/book', requireAuth, asyncHandler(async (req, res) => {
  const booking = await bookTickets({ eventId: req.params.id, userId: req.user.id, tickets: req.body.tickets });
  res.status(201).json({ booking });
}));
export default router;
