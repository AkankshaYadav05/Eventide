import { Router } from 'express';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/dashboard', requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
  const now = new Date();
  const upcomingFilter = { deleted_at: null, starts_at: { $gt: now } };
  const [upcomingEvents, capacityRows, confirmedBookings, cancelledBookings] = await Promise.all([
    Event.find(upcomingFilter).sort({ starts_at: 1 }).limit(5),
    Event.aggregate([
      { $match: upcomingFilter },
      {
        $group: {
          _id: null,
          upcomingEvents: { $sum: 1 },
          seatsAvailable: { $sum: '$seats_available' },
          seatsReserved: { $sum: { $subtract: ['$total_seats', '$seats_available'] } }
        }
      }
    ]),
    Booking.countDocuments({ status: 'confirmed' }),
    Booking.countDocuments({ status: 'cancelled' })
  ]);
  const capacity = capacityRows[0] || { upcomingEvents: 0, seatsAvailable: 0, seatsReserved: 0 };

  res.json({
    stats: {
      upcomingEvents: capacity.upcomingEvents,
      seatsAvailable: capacity.seatsAvailable,
      seatsReserved: capacity.seatsReserved,
      confirmedBookings,
      cancelledBookings
    },
    upcomingEvents
  });
}));

export default router;
