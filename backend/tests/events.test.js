import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Event from '../src/models/Event.js';
let mongo, adminToken, userToken;
beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters';
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  const admin = await User.create({ full_name: 'Admin', email: 'admin@example.com', password: 'hashed-password', role: 'admin' });
  const user = await User.create({ full_name: 'User', email: 'user@example.com', password: 'hashed-password' });
  adminToken = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET); userToken = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
});
afterEach(async () => { await Event.deleteMany({}); });
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
const payload = { event_code: 'EVT-TEST', name: 'Test Conference', venue: 'Pune', category: 'conference', starts_at: '2027-03-20T10:00:00.000Z', ticket_price: 500, total_seats: 100, seats_available: 100, description: 'Test event' };
describe('event API authorization and uniqueness', () => {
  test('rejects event creation by a normal user', async () => {
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${userToken}`).send(payload);
    expect(response.status).toBe(403);
  });
  test('allows admin to create an event', async () => {
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(payload);
    expect(response.status).toBe(201);
    expect(response.body.event.event_code).toBe('EVT-TEST');
  });
  test('rejects duplicate event codes', async () => {
    await Event.create(payload);
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({ ...payload, name: 'Duplicate' });
    expect(response.status).toBe(409);
  });
});
