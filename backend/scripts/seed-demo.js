import 'dotenv/config';
import mongoose from 'mongoose';
import Event from '../src/models/Event.js';
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
await mongoose.connect(process.env.MONGODB_URI);
const events = [
  { event_code: 'EVT-PUN-001', name: 'Pune Indie Music Night', venue: 'Mahalakshmi Lawns, Pune', category: 'concert', starts_at: '2027-02-14T18:30:00+05:30', ticket_price: 899, total_seats: 500, seats_available: 500, description: 'An evening of independent artists, live bands and local sounds.', visual_key: 'coral' },
  { event_code: 'EVT-BLR-002', name: 'India Developer Summit', venue: 'KTPO, Bengaluru', category: 'conference', starts_at: '2027-03-06T09:00:00+05:30', ticket_price: 1499, total_seats: 800, seats_available: 800, description: 'Engineering talks, practical workshops and conversations with builders.', visual_key: 'blue' },
  { event_code: 'EVT-MUM-003', name: 'Mumbai Football Showcase', venue: 'Cooperage Ground, Mumbai', category: 'sports', starts_at: '2027-03-21T17:00:00+05:30', ticket_price: 599, total_seats: 1200, seats_available: 1200, description: 'A live football showcase for fans and families.', visual_key: 'mint' },
  { event_code: 'EVT-HYD-004', name: 'Theatre Under the Stars', venue: 'Shilpakala Vedika, Hyderabad', category: 'theatre', starts_at: '2027-04-10T19:00:00+05:30', ticket_price: 499, total_seats: 350, seats_available: 350, description: 'A contemporary stage production with a local cast.', visual_key: 'amber' },
  { event_code: 'EVT-DEL-005', name: 'Design Thinking Workshop', venue: 'India Habitat Centre, New Delhi', category: 'workshop', starts_at: '2027-04-24T10:00:00+05:30', ticket_price: 799, total_seats: 100, seats_available: 100, description: 'A hands-on workshop for solving real product problems.', visual_key: 'sand' }
];
for (const event of events) await Event.updateOne({ event_code: event.event_code }, { $setOnInsert: event }, { upsert: true });
console.log(`Seeded ${events.length} demo events (existing event codes were left unchanged).`);
await mongoose.disconnect();
