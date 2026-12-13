import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import Booking from '../src/models/Booking.js';
import Event from '../src/models/Event.js';
import User from '../src/models/User.js';

let mongo;
let userToken;
let organizerToken;
let user;
let organizer;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  user = await User.create({ full_name: 'User', email: 'user@example.com', password: 'hashed-password' });
  organizer = await User.create({ full_name: 'Organizer', email: 'organizer@example.com', password: 'hashed-password', role: 'organizer' });
  userToken = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
  organizerToken = jwt.sign({ sub: organizer.id }, process.env.JWT_SECRET);
});

afterEach(async () => {
  await Booking.deleteMany({});
  await Event.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('organizer dashboard API', () => {
  test('requires an authenticated organizer', async () => {
    const anonymous = await request(app).get('/api/organizer/dashboard');
    const attendee = await request(app)
      .get('/api/organizer/dashboard')
      .set('Authorization', `Bearer ${userToken}`);

    expect(anonymous.status).toBe(401);
    expect(attendee.status).toBe(403);
  });

  test('returns only an organizer own event and booking metrics', async () => {
    const ownEvent = await Event.create({
      event_code: 'ORG-1',
      name: 'Organizer event',
      venue: 'Pune',
      category: 'concert',
      starts_at: new Date(Date.now() + 86400000),
      ticket_price: 750,
      total_seats: 20,
      seats_available: 8,
      created_by: organizer.id
    });
    await Event.create({
      event_code: 'OTHER-1',
      name: 'Another organizer event',
      venue: 'Mumbai',
      category: 'theatre',
      starts_at: new Date(Date.now() + 86400000),
      ticket_price: 500,
      total_seats: 100,
      seats_available: 90,
      created_by: user.id
    });
    await Booking.create([
      { user_id: user.id, event_id: ownEvent.id, tickets: 2, ticket_price_at_booking: 750, total_price: 1500, status: 'confirmed' },
      { user_id: user.id, event_id: ownEvent.id, tickets: 1, ticket_price_at_booking: 750, total_price: 750, status: 'cancelled' }
    ]);

    const response = await request(app)
      .get('/api/organizer/dashboard')
      .set('Authorization', `Bearer ${organizerToken}`);
    expect(response.status).toBe(200);
    expect(response.body.stats).toEqual({
      upcomingEvents: 1,
      seatsAvailable: 8,
      seatsReserved: 12,
      confirmedBookings: 1,
      cancelledBookings: 1
    });
    expect(response.body.upcomingEvents.map((event) => event.event_code)).toEqual(['ORG-1']);
  });
});
