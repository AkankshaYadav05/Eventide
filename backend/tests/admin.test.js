import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import Booking from '../src/models/Booking.js';
import Event from '../src/models/Event.js';
import User from '../src/models/User.js';

let mongo;
let adminToken;
let userToken;
let admin;
let user;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  admin = await User.create({ full_name: 'Admin', email: 'admin@example.com', password: 'hashed-password', role: 'admin' });
  user = await User.create({ full_name: 'User', email: 'user@example.com', password: 'hashed-password' });
  adminToken = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET);
  userToken = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
});

afterEach(async () => {
  await Booking.deleteMany({});
  await Event.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('admin dashboard API', () => {
  test('requires an authenticated administrator', async () => {
    const anonymous = await request(app).get('/api/admin/dashboard');
    const attendee = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`);

    expect(anonymous.status).toBe(401);
    expect(attendee.status).toBe(403);
  });

  test('returns upcoming-event capacity and booking totals to an admin', async () => {
    const event = await Event.create({
      event_code: 'ADMIN-1',
      name: 'Admin dashboard event',
      venue: 'Pune',
      category: 'concert',
      starts_at: new Date(Date.now() + 86400000),
      ticket_price: 750,
      total_seats: 20,
      seats_available: 8
    });
    await Booking.create([
      { user_id: user.id, event_id: event.id, tickets: 2, ticket_price_at_booking: 750, total_price: 1500, status: 'confirmed' },
      { user_id: user.id, event_id: event.id, tickets: 1, ticket_price_at_booking: 750, total_price: 750, status: 'cancelled' }
    ]);

    const response = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.stats).toEqual({
      upcomingEvents: 1,
      seatsAvailable: 8,
      seatsReserved: 12,
      confirmedBookings: 1,
      cancelledBookings: 1
    });
    expect(response.body.upcomingEvents[0].event_code).toBe('ADMIN-1');
  });
});
