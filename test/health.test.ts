import request from 'supertest';
import { createApp } from '../src/app';
import { fakeDb, fakePesquisasStore, fakeQuesitosStore, TEST_API_KEY } from './support/fakeStores';

describe('GET /health', () => {
  it('responds 200 when the database connection is up, without needing an API key', async () => {
    const db = fakeDb(jest.fn().mockResolvedValue([{ '?column?': 1 }]));
    const app = createApp({
      db,
      pesquisasStore: fakePesquisasStore(),
      quesitosStore: fakeQuesitosStore(),
      apiKey: TEST_API_KEY,
    });

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('responds 503 when the database connection is down', async () => {
    const db = fakeDb(jest.fn().mockRejectedValue(new Error('connection refused')));
    const app = createApp({
      db,
      pesquisasStore: fakePesquisasStore(),
      quesitosStore: fakeQuesitosStore(),
      apiKey: TEST_API_KEY,
    });

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error' });
  });
});
