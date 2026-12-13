import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Event from '../src/models/Event.js';
let mongo, userToken, organizerToken, otherOrganizerToken, organizerId, otherOrganizerId;
beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters';
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  const user = await User.create({ full_name: 'User', email: 'user@example.com', password: 'hashed-password' });
  const organizer = await User.create({ full_name: 'Organizer', email: 'organizer@example.com', password: 'hashed-password', role: 'organizer' });
  const otherOrganizer = await User.create({ full_name: 'Other Organizer', email: 'other-organizer@example.com', password: 'hashed-password', role: 'organizer' });
  organizerId = organizer.id;
  otherOrganizerId = otherOrganizer.id;
  userToken = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
  organizerToken = jwt.sign({ sub: organizer.id }, process.env.JWT_SECRET);
  otherOrganizerToken = jwt.sign({ sub: otherOrganizer.id }, process.env.JWT_SECRET);
});
afterEach(async () => { await Event.deleteMany({}); });
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
const payload = { event_code: 'EVT-TEST', name: 'Test Conference', venue: 'Pune', category: 'conference', starts_at: '2027-03-20T10:00:00.000Z', ticket_price: 500, total_seats: 100, seats_available: 100, description: 'Test event' };
describe('event API authorization and uniqueness', () => {
  test('rejects event creation by a normal user', async () => {
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${userToken}`).send(payload);
    expect(response.status).toBe(403);
  });
  test('allows organizers to publish events visible to attendees and only in their own event list', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ ...payload, created_by: otherOrganizerId });
    const organizerEvents = await request(app)
      .get('/api/events/mine')
      .set('Authorization', `Bearer ${organizerToken}`);
    const otherOrganizerEvents = await request(app)
      .get('/api/events/mine')
      .set('Authorization', `Bearer ${otherOrganizerToken}`);
    const publicEvents = await request(app).get('/api/events');

    expect(created.status).toBe(201);
    expect(created.body.event.created_by).toBe(organizerId);
    expect(organizerEvents.body.events.map((event) => event.event_code)).toContain(payload.event_code);
    expect(otherOrganizerEvents.body.events).toHaveLength(0);
    expect(publicEvents.body.events.map((event) => event.event_code)).toContain(payload.event_code);
  });
  test('prevents an organizer from changing another organizer event', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send(payload);
    const eventId = created.body.event.id;
    const update = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${otherOrganizerToken}`)
      .send({ name: 'Unauthorized update' });
    const addSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${otherOrganizerToken}`)
      .send({ seats: 10 });
    const remove = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${otherOrganizerToken}`);
    const stored = await Event.findById(eventId);

    expect(update.status).toBe(404);
    expect(addSeats.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(stored.name).toBe(payload.name);
    expect(stored.seats_available).toBe(payload.seats_available);
  });
  test('rejects duplicate event codes', async () => {
    await Event.create(payload);
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${organizerToken}`).send({ ...payload, name: 'Duplicate' });
    expect(response.status).toBe(409);
  });
});
