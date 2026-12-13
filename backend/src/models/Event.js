import mongoose from 'mongoose';
const eventSchema = new mongoose.Schema({
  event_code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  venue: { type: String, required: true, trim: true },
  category: { type: String, required: true, enum: ['concert', 'conference', 'sports', 'theatre', 'workshop', 'other'] },
  starts_at: { type: Date, required: true },
  ticket_price: { type: Number, required: true, min: 0 },
  total_seats: { type: Number, required: true, min: 1, validate: Number.isInteger },
  seats_available: { type: Number, required: true, min: 0, validate: Number.isInteger },
  description: { type: String, default: '' },
  visual_key: { type: String, default: 'midnight' },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  deleted_at: { type: Date, default: null }
}, { toJSON: { virtuals: true }, toObject: { virtuals: true }, timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
eventSchema.index({ starts_at: 1, category: 1 });
eventSchema.index({ name: 'text', venue: 'text', event_code: 'text' });
eventSchema.pre('validate', function(next) {
  if (this.seats_available > this.total_seats) this.invalidate('seats_available', 'Available seats cannot exceed total seats');
  next();
});
export default mongoose.model('Event', eventSchema);
