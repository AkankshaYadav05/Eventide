import request from 'supertest';
import app from '../src/app.js';

describe('development CORS origins', () => {
  test.each(['http://localhost:5174', 'http://127.0.0.1:5173'])(
    'allows the local frontend origin %s',
    async (origin) => {
      const response = await request(app)
        .options('/api/events')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'GET');

      expect(response.headers['access-control-allow-origin']).toBe(origin);
    }
  );

  test('does not allow arbitrary origins', async () => {
    const response = await request(app)
      .options('/api/events')
      .set('Origin', 'https://other.example')
      .set('Access-Control-Request-Method', 'GET');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
