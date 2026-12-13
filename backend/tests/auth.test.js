import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';

let mongo;
beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});
afterEach(async () => { await User.deleteMany({}); });
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

describe('authentication API', () => {
  test('accepts a six-character password and rejects shorter passwords', async () => {
    const tooShort = await request(app).post('/api/auth/register').send({
      name: 'Short Password',
      email: 'short@example.com',
      password: '12345'
    });
    const minimumLength = await request(app).post('/api/auth/register').send({
      name: 'Minimum Password',
      email: 'minimum@example.com',
      password: '123456'
    });

    expect(tooShort.status).toBe(400);
    expect(minimumLength.status).toBe(201);
  });

  test('registers a user with a hashed password and default user role', async () => {
    const response = await request(app).post('/api/auth/register').send({ name: 'Alex Morgan', email: 'alex@example.com', password: 'strong-pass-123' });
    expect(response.status).toBe(201);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user.role).toBe('user');
    const saved = await User.findOne({ email: 'alex@example.com' }).select('+password');
    expect(saved.password).not.toBe('strong-pass-123');
  });
  test('rejects duplicate email registration', async () => {
    await request(app).post('/api/auth/register').send({ name: 'Alex', email: 'alex@example.com', password: 'strong-pass-123' });
    const response = await request(app).post('/api/auth/register').send({ name: 'Alex 2', email: 'alex@example.com', password: 'strong-pass-123' });
    expect(response.status).toBe(409);
  });
  test('allows self-service organizer registration but rejects any third role', async () => {
    const organizer = await request(app).post('/api/auth/register').send({
      name: 'Event Host',
      email: 'host@example.com',
      password: 'strong-pass-123',
      role: 'organizer'
    });
    const invalidRole = await request(app).post('/api/auth/register').send({
      name: 'Invalid Role',
      email: 'invalid-role@example.com',
      password: 'strong-pass-123',
      role: 'admin'
    });

    expect(organizer.status).toBe(201);
    expect(organizer.body.user.role).toBe('organizer');
    expect(invalidRole.status).toBe(400);
    expect(await User.exists({ email: 'invalid-role@example.com' })).toBe(false);
  });
  test('allows organizers to sign in only through the organizer role', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Event Host',
      email: 'host@example.com',
      password: 'strong-pass-123',
      role: 'organizer'
    });

    const organizerLogin = await request(app).post('/api/auth/login').send({
      email: 'host@example.com',
      password: 'strong-pass-123',
      role: 'organizer'
    });
    const attendeeLogin = await request(app).post('/api/auth/login').send({
      email: 'host@example.com',
      password: 'strong-pass-123',
      role: 'user'
    });

    expect(organizerLogin.status).toBe(200);
    expect(organizerLogin.body.user.role).toBe('organizer');
    expect(attendeeLogin.status).toBe(403);
  });
  test('rejects invalid credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    expect(response.status).toBe(401);
  });
  test('rejects login attempts using an unsupported role', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'strong-pass-123',
      role: 'admin'
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Role must be user or organizer');
  });
});
