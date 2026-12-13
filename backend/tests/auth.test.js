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
  test('rejects invalid credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    expect(response.status).toBe(401);
  });
  test('requires an administrator role for administrator sign-in', async () => {
    await request(app).post('/api/auth/register').send({ name: 'Alex', email: 'alex@example.com', password: 'strong-pass-123' });

    const attendeeAttempt = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'strong-pass-123',
      role: 'admin'
    });

    expect(attendeeAttempt.status).toBe(403);
    expect(attendeeAttempt.body.message).toBe('This account does not have administrator access');

    await User.updateOne({ email: 'alex@example.com' }, { role: 'admin' });
    const adminAttempt = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'strong-pass-123',
      role: 'admin'
    });

    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.user.role).toBe('admin');
    expect(adminAttempt.body.token).toBeTruthy();
  });
});
