import request from 'supertest';
import { createApp } from '../../src/app';
import { fakeDb, fakePesquisasStore, fakeQuesitosStore } from '../support/fakeStores';
import type { Pesquisa } from '../../src/pesquisas/pesquisa.entity';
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
    status: 'extracted',
    fonteResultado: 'poder360',
    resultPdfUrl: 'https://static.poder360.com.br/x.pdf',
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
    ...overrides,
  };
}

describe('GET /pesquisas/:protocolo', () => {
  it('returns the pesquisa and its quesitos when found', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(pesquisa()) });
    const quesitosStore = fakeQuesitosStore({ findByPesquisaId: jest.fn().mockResolvedValue([quesito()]) });
    const app = createApp({ db: fakeDb(jest.fn()), pesquisasStore, quesitosStore });

    const response = await request(app).get('/pesquisas/BR-08602%2F2026');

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
      quesitos: [
        {
          tipo: 'estimulada',
          candidatoNomeExtraido: 'Fulano',
          partido: 'PT',
          percentual: 42.5,
          candidatoId: null,
          confidenceScore: 0.95,
          reviewStatus: 'auto_published',
        },
      ],
    });
    expect(pesquisasStore.findByProtocolo).toHaveBeenCalledWith('BR086022026');
  });

  it('responds 404 when no pesquisa matches the protocolo', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(null) });
    const app = createApp({ db: fakeDb(jest.fn()), pesquisasStore, quesitosStore: fakeQuesitosStore() });

    const response = await request(app).get('/pesquisas/BR-99999%2F2026');

    expect(response.status).toBe(404);
  });

  it('resolves a protocolo passed in its separator-free TSE form too', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(pesquisa()) });
    const app = createApp({ db: fakeDb(jest.fn()), pesquisasStore, quesitosStore: fakeQuesitosStore() });

    const response = await request(app).get('/pesquisas/BR086022026');

    expect(response.status).toBe(200);
    expect(pesquisasStore.findByProtocolo).toHaveBeenCalledWith('BR086022026');
  });

  it('filters out non-estimulada quesitos, since this ticket only ever produces those', async () => {
    const pesquisasStore = fakePesquisasStore({ findByProtocolo: jest.fn().mockResolvedValue(pesquisa()) });
    const quesitosStore = fakeQuesitosStore({
      findByPesquisaId: jest.fn().mockResolvedValue([
        quesito({ tipo: 'estimulada', candidatoNomeExtraido: 'Fulano' }),
        quesito({ id: 2, tipo: 'rejeicao', candidatoNomeExtraido: 'Fulano' }),
      ]),
    });
    const app = createApp({ db: fakeDb(jest.fn()), pesquisasStore, quesitosStore });

    const response = await request(app).get('/pesquisas/BR086022026');

    expect(response.body.quesitos).toHaveLength(1);
    expect(response.body.quesitos[0].tipo).toBe('estimulada');
  });

  it('returns an empty quesitos array for a pesquisa still pending extraction', async () => {
    const pesquisasStore = fakePesquisasStore({
      findByProtocolo: jest.fn().mockResolvedValue(pesquisa({ status: 'pending_result', fonteResultado: null, resultPdfUrl: null })),
    });
    const quesitosStore = fakeQuesitosStore({ findByPesquisaId: jest.fn().mockResolvedValue([]) });
    const app = createApp({ db: fakeDb(jest.fn()), pesquisasStore, quesitosStore });

    const response = await request(app).get('/pesquisas/BR086022026');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('pending_result');
    expect(response.body.quesitos).toEqual([]);
  });
});
