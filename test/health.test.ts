import request from 'supertest';
import { createApp } from '../src/app';
import type { Queryable } from '../src/db/queryable';

function fakeDb(query: Queryable['query']): Queryable {
  return { query };
}

describe('GET /health', () => {
  it('responds 200 when the database connection is up', async () => {
    const db = fakeDb(jest.fn().mockResolvedValue([{ '?column?': 1 }]));
    const app = createApp(db);

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('responds 503 when the database connection is down', async () => {
    const db = fakeDb(jest.fn().mockRejectedValue(new Error('connection refused')));
    const app = createApp(db);

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error' });
  });
});
