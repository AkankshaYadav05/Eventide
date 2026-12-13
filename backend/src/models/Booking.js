import mongoose from 'mongoose';
const bookingSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  event_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  tickets: { type: Number, required: true, min: 1, validate: Number.isInteger },
  ticket_price_at_booking: { type: Number, required: true, min: 0 },
  total_price: { type: Number, required: true, min: 0 },
  booked_at: { type: Date, default: Date.now },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' }
}, { toJSON: { virtuals: true }, toObject: { virtuals: true }, timestamps: false });
bookingSchema.index({ user_id: 1, booked_at: -1 });
export default mongoose.model('Booking', bookingSchema);
