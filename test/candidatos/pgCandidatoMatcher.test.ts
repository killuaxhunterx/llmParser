import { fakeDb } from '../support/fakeStores';
import { PgCandidatoMatcher } from '../../src/candidatos/pgCandidatoMatcher';

describe('PgCandidatoMatcher', () => {
  it('queries cubo_fato_candidato scoped to cargo/uf/ano and returns the best match above threshold', async () => {
    const query = jest.fn().mockResolvedValue([
      { candidatoId: 42, nome: 'Fulano de Tal', similarity: 0.82 },
      { candidatoId: 7, nome: 'Fulano da Silva', similarity: 0.6 },
    ]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    const match = await matcher.findMatch('Fulano de Tal', { cargo: 'Presidente', uf: 'BR', ano: 2026 });

    expect(match).toEqual({ candidatoId: 42, confidence: 0.82 });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('cubo_fato_candidato'), [
      'Fulano de Tal',
      'Presidente',
      'BR',
      2026,
    ]);
  });

  it('returns null when the query finds no candidates', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    const match = await matcher.findMatch('Ninguém Conhecido', { cargo: 'Presidente', uf: 'BR', ano: 2026 });

    expect(match).toBeNull();
  });

  it('returns null when the best match is below the confidence threshold', async () => {
    const query = jest.fn().mockResolvedValue([{ candidatoId: 42, nome: 'Fulano de Tal', similarity: 0.2 }]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    const match = await matcher.findMatch('Fulano de Tal', { cargo: 'Presidente', uf: 'BR', ano: 2026 });

    expect(match).toBeNull();
  });
});
