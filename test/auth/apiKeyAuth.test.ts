import express from 'express';
import request from 'supertest';
import { createApiKeyAuth } from '../../src/auth/apiKeyAuth';

function appWithAuth(apiKey: string) {
  const app = express();
  app.use(createApiKeyAuth(apiKey));
  app.get('/protected', (_req, res) => res.status(200).json({ ok: true }));
  return app;
}

describe('createApiKeyAuth', () => {
  it('responds 401 when the Authorization header is missing', async () => {
    const response = await request(appWithAuth('secret')).get('/protected');

    expect(response.status).toBe(401);
  });

  it('responds 403 when the bearer token does not match the configured key', async () => {
    const response = await request(appWithAuth('secret')).get('/protected').set('Authorization', 'Bearer wrong');

    expect(response.status).toBe(403);
  });

  it('responds 403 when the Authorization header is not a Bearer scheme', async () => {
    const response = await request(appWithAuth('secret')).get('/protected').set('Authorization', 'Basic secret');

    expect(response.status).toBe(403);
  });

  it('calls through when the bearer token matches the configured key', async () => {
    const response = await request(appWithAuth('secret')).get('/protected').set('Authorization', 'Bearer secret');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });
});
