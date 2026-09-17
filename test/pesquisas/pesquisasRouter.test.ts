import request from 'supertest';
import { createApp } from '../../src/app';
import { fakeDb, fakePesquisasStore, fakeQuesitosStore, TEST_API_KEY } from '../support/fakeStores';
import type { Pesquisa } from '../../src/pesquisas/pesquisa.entity';
import type { PesquisasStore } from '../../src/pesquisas/pesquisasStore';
import type { Quesito } from '../../src/pesquisas/quesito.entity';

function pesquisa(overrides: Partial<Pesquisa> = {}): Pesquisa {
  return {
    id: 7,
    protocolo: 'BR086022026',
    instituto: 'Instituto',
    contratante: 'Contratante A; Contratante B',
    pagante: 'Pagante A',
    cargo: 'Presidente',
    uf: 'BR',
    abrangencia: 'nacional',
    dataInicioCampo: '2026-01-01',
    dataFimCampo: '2026-01-05',
    dataRegistro: '2026-01-06',
    dataDivulgacao: null,
    status: 'extracted',
    fonteResultado: 'poder360',
    resultPdfUrl: 'https://static.poder360.com.br/x.pdf',
    failureReason: null,
    createdAt: new Date('2026-01-06T00:00:00Z'),
    updatedAt: new Date('2026-01-07T00:00:00Z'),
    ...overrides,
  };
}

function quesito(overrides: Partial<Quesito> = {}): Quesito {
  return {
    id: 1,
    pesquisaId: 7,
    tipo: 'estimulada',
    candidatoNomeExtraido: 'Fulano',
    partido: 'PT',
    percentual: 42.5,
    candidatoId: null,
    confidenceScore: 0.95,
    reviewStatus: 'auto_published',
    adversarioNomeExtraido: null,
    ...overrides,
  };
}

function app(overrides: { pesquisasStore?: PesquisasStore; quesitosStore?: ReturnType<typeof fakeQuesitosStore> } = {}) {
  return createApp({
    db: fakeDb(jest.fn()),
    pesquisasStore: overrides.pesquisasStore ?? fakePesquisasStore(),
    quesitosStore: overrides.quesitosStore ?? fakeQuesitosStore(),
    apiKey: TEST_API_KEY,
  });
}

const auth = { Authorization: `Bearer ${TEST_API_KEY}` };

describe('GET /pesquisas/:protocolo', () => {
  it('returns the pesquisa and its quesitos when found', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(pesquisa()) });
    const quesitosStore = fakeQuesitosStore({ findByPesquisaId: jest.fn().mockResolvedValue([quesito()]) });

    const response = await request(app({ pesquisasStore, quesitosStore })).get('/pesquisas/BR-08602%2F2026').set(auth);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      protocolo: 'BR086022026',
      instituto: 'Instituto',
      contratante: 'Contratante A; Contratante B',
      pagante: 'Pagante A',
      cargo: 'Presidente',
      uf: 'BR',
      abrangencia: 'nacional',
      dataInicioCampo: '2026-01-01',
      dataFimCampo: '2026-01-05',
      dataRegistro: '2026-01-06',
      status: 'extracted',
      fonteResultado: 'poder360',
      failureReason: null,
      quesitos: [
        {
          tipo: 'estimulada',
          candidatoNomeExtraido: 'Fulano',
          partido: 'PT',
          percentual: 42.5,
          candidatoId: null,
          confidenceScore: 0.95,
          reviewStatus: 'auto_published',
          adversarioNomeExtraido: null,
        },
      ],
    });
    expect(pesquisasStore.findByProtocolo).toHaveBeenCalledWith('BR086022026');
  });

  it('responds 404 when no pesquisa matches the protocolo', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(null) });

    const response = await request(app({ pesquisasStore })).get('/pesquisas/BR-99999%2F2026').set(auth);

    expect(response.status).toBe(404);
  });

  it('resolves a protocolo passed in its separator-free TSE form too', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(pesquisa()) });

    const response = await request(app({ pesquisasStore })).get('/pesquisas/BR086022026').set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findByProtocolo).toHaveBeenCalledWith('BR086022026');
  });

  it('returns every quesito tipo for a pesquisa, including the 2º turno pairing', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(pesquisa()) });
    const quesitosStore = fakeQuesitosStore({
      findByPesquisaId: jest.fn().mockResolvedValue([
        quesito({ id: 1, tipo: 'estimulada', candidatoNomeExtraido: 'Fulano' }),
        quesito({ id: 2, tipo: 'espontanea', candidatoNomeExtraido: 'Fulano' }),
        quesito({ id: 3, tipo: 'rejeicao', candidatoNomeExtraido: 'Fulano' }),
        quesito({
          id: 4,
          tipo: 'segundo_turno_cenario',
          candidatoNomeExtraido: 'Fulano',
          adversarioNomeExtraido: 'Beltrano',
        }),
        quesito({
          id: 5,
          tipo: 'segundo_turno_cenario',
          candidatoNomeExtraido: 'Beltrano',
          adversarioNomeExtraido: 'Fulano',
        }),
      ]),
    });

    const response = await request(app({ pesquisasStore, quesitosStore })).get('/pesquisas/BR086022026').set(auth);

    expect(response.body.quesitos).toHaveLength(5);
    expect(response.body.quesitos.map((q: { tipo: string }) => q.tipo)).toEqual([
      'estimulada',
      'espontanea',
      'rejeicao',
      'segundo_turno_cenario',
      'segundo_turno_cenario',
    ]);
    const [, , , fulanoCenario, beltranoCenario] = response.body.quesitos;
    expect(fulanoCenario.adversarioNomeExtraido).toBe('Beltrano');
    expect(beltranoCenario.adversarioNomeExtraido).toBe('Fulano');
  });

  it('returns an empty quesitos array for a pesquisa still pending extraction', async () => {
    const pesquisasStore = fakePesquisasStore({
      findByProtocolo: jest.fn().mockResolvedValue(pesquisa({ status: 'pending_result', fonteResultado: null, resultPdfUrl: null })),
    });
    const quesitosStore = fakeQuesitosStore({ findByPesquisaId: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore, quesitosStore })).get('/pesquisas/BR086022026').set(auth);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('pending_result');
    expect(response.body.quesitos).toEqual([]);
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).get('/pesquisas/BR086022026');

    expect(response.status).toBe(401);
  });

  it('responds 403 with an invalid API key', async () => {
    const response = await request(app()).get('/pesquisas/BR086022026').set('Authorization', 'Bearer wrong-key');

    expect(response.status).toBe(403);
  });
});

describe('GET /pesquisas', () => {
  it('returns every matching pesquisa with its quesitos, with no filters applied', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([pesquisa()]) });
    const quesitosStore = fakeQuesitosStore({ findByPesquisaId: jest.fn().mockResolvedValue([quesito()]) });

    const response = await request(app({ pesquisasStore, quesitosStore })).get('/pesquisas').set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({});
    expect(response.body).toHaveLength(1);
    expect(response.body[0].protocolo).toBe('BR086022026');
    expect(response.body[0].quesitos).toHaveLength(1);
  });

  it('filters by cargo alone', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore })).get('/pesquisas').query({ cargo: 'Presidente' }).set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({ cargo: 'Presidente' });
  });

  it('filters by uf alone', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore })).get('/pesquisas').query({ uf: 'SP' }).set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({ uf: 'SP' });
  });

  it('filters by a from/to date range alone', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore }))
      .get('/pesquisas')
      .query({ from: '2026-01-01', to: '2026-06-30' })
      .set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({ from: '2026-01-01', to: '2026-06-30' });
  });

  it('filters by candidato_id alone', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore })).get('/pesquisas').query({ candidato_id: '42' }).set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({ candidatoId: 42 });
  });

  it('combines every filter together', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore }))
      .get('/pesquisas')
      .query({ cargo: 'Presidente', uf: 'SP', from: '2026-01-01', to: '2026-06-30', candidato_id: '42' })
      .set(auth);

    expect(response.status).toBe(200);
    expect(pesquisasStore.findMany).toHaveBeenCalledWith({
      cargo: 'Presidente',
      uf: 'SP',
      from: '2026-01-01',
      to: '2026-06-30',
      candidatoId: 42,
    });
  });

  it('responds 400 when candidato_id is not an integer', async () => {
    const pesquisasStore = fakePesquisasStore({ findMany: jest.fn().mockResolvedValue([]) });

    const response = await request(app({ pesquisasStore })).get('/pesquisas').query({ candidato_id: 'nope' }).set(auth);

    expect(response.status).toBe(400);
    expect(pesquisasStore.findMany).not.toHaveBeenCalled();
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).get('/pesquisas');

    expect(response.status).toBe(401);
  });
});

describe('GET /pesquisas/failed', () => {
  it('lists failed pesquisas with their failure reason', async () => {
    const pesquisasStore = fakePesquisasStore({
      findFailed: jest.fn().mockResolvedValue([
        pesquisa({ status: 'failed', failureReason: 'LLM extraction returned no text output' }),
      ]),
    });

    const response = await request(app({ pesquisasStore })).get('/pesquisas/failed').set(auth);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].status).toBe('failed');
    expect(response.body[0].failureReason).toBe('LLM extraction returned no text output');
  });

  it('is matched before /pesquisas/:protocolo, not swallowed by it', async () => {
    const findByProtocolo = jest.fn();
    const pesquisasStore = fakePesquisasStore({ findFailed: jest.fn().mockResolvedValue([]), findByProtocolo });

    const response = await request(app({ pesquisasStore })).get('/pesquisas/failed').set(auth);

    expect(response.status).toBe(200);
    expect(findByProtocolo).not.toHaveBeenCalled();
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).get('/pesquisas/failed');

    expect(response.status).toBe(401);
  });
});

describe('POST /pesquisas/:protocolo/retry', () => {
  it('resets a failed pesquisa to pending_extraction and returns 204', async () => {
    const pesquisasStore = fakePesquisasStore({ retryFailed: jest.fn().mockResolvedValue(true) });

    const response = await request(app({ pesquisasStore })).post('/pesquisas/BR086022026/retry').set(auth);

    expect(response.status).toBe(204);
    expect(pesquisasStore.retryFailed).toHaveBeenCalledWith('BR086022026');
  });

  it('resolves a protocolo passed in its hyphen/slash form too', async () => {
    const pesquisasStore = fakePesquisasStore({ retryFailed: jest.fn().mockResolvedValue(true) });

    const response = await request(app({ pesquisasStore })).post('/pesquisas/BR-08602%2F2026/retry').set(auth);

    expect(response.status).toBe(204);
    expect(pesquisasStore.retryFailed).toHaveBeenCalledWith('BR086022026');
  });

  it('responds 404 when no failed pesquisa matches the protocolo', async () => {
    const pesquisasStore = fakePesquisasStore({ retryFailed: jest.fn().mockResolvedValue(false) });

    const response = await request(app({ pesquisasStore })).post('/pesquisas/BR099999026/retry').set(auth);

    expect(response.status).toBe(404);
  });

  it('responds 401 without an Authorization header', async () => {
    const response = await request(app()).post('/pesquisas/BR086022026/retry');

    expect(response.status).toBe(401);
  });
});
