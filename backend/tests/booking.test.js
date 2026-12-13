import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Event from '../src/models/Event.js';
import Booking from '../src/models/Booking.js';
let replicaSet, user, token, event;
beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters';
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  user = await User.create({ full_name: 'Booking User', email: 'booker@example.com', password: 'hashed-password' });
  token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
});
beforeEach(async () => {
  await Booking.deleteMany({}); await Event.deleteMany({});
  event = await Event.create({ event_code: 'BOOK-1', name: 'Future Event', venue: 'Pune', category: 'concert', starts_at: new Date(Date.now() + 86400000), ticket_price: 750, total_seats: 5, seats_available: 5 });
});
afterAll(async () => { await mongoose.disconnect(); await replicaSet.stop(); });
describe('ticket booking and cancellation', () => {
  test('books tickets, snapshots price and deducts inventory', async () => {
    const response = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 2 });
    expect(response.status).toBe(201);
    expect(response.body.booking.total_price).toBe(1500);
    expect((await Event.findById(event.id)).seats_available).toBe(3);
  });
  test.each([0, -1, 1.5])('rejects invalid ticket count %s without changing seats', async (tickets) => {
    const response = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets });
    expect(response.status).toBe(400);
    expect((await Event.findById(event.id)).seats_available).toBe(5);
  });
  test('rejects overselling without changing seats', async () => {
    const response = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 6 });
    expect(response.status).toBe(409);
    expect((await Event.findById(event.id)).seats_available).toBe(5);
  });

  test('preserves the ticket price snapshot if the event price changes later', async () => {
    const created = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
    await Event.updateOne({ _id: event.id }, { $set: { ticket_price: 1200 } });
    const stored = await Booking.findById(created.body.booking._id);
    expect(stored.ticket_price_at_booking).toBe(750);
    expect(stored.total_price).toBe(750);
  });
  test('rejects booking after the event has started', async () => {
    await Event.updateOne({ _id: event.id }, { $set: { starts_at: new Date(Date.now() - 1000) } });
    const response = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
    expect(response.status).toBe(409);
    expect((await Event.findById(event.id)).seats_available).toBe(5);
  });
  test('does not allow another user to cancel a booking', async () => {
    const created = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
    const other = await User.create({ full_name: 'Other User', email: 'other@example.com', password: 'hashed-password' });
    const otherToken = jwt.sign({ sub: other.id }, process.env.JWT_SECRET);
    const response = await request(app).post(`/api/bookings/${created.body.booking._id}/cancel`).set('Authorization', `Bearer ${otherToken}`);
    expect(response.status).toBe(404);
    expect((await Event.findById(event.id)).seats_available).toBe(4);
  });
  test('prevents concurrent requests from overselling the remaining seats', async () => {
    const responses = await Promise.all([1, 2].map(() => request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 4 })));
    expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
    expect(responses.filter((response) => response.status >= 400)).toHaveLength(1);
    expect((await Event.findById(event.id)).seats_available).toBe(1);
  });
  test('cancels an owned booking once and restores seats', async () => {
    const created = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 2 });
    const bookingId = created.body.booking._id;
    const cancelled = await request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${token}`);
    expect(cancelled.status).toBe(200);
    expect((await Event.findById(event.id)).seats_available).toBe(5);
    const repeated = await request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${token}`);
    expect(repeated.status).toBe(409);
  });
});
