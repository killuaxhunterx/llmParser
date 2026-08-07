import { fakeDb } from '../support/fakeStores';
import { PgCandidatoMatcher } from '../../src/candidatos/pgCandidatoMatcher';

describe('PgCandidatoMatcher', () => {
  it('queries cubo_fato_candidato by its real column names, scoped to cargo/uf/ano, and returns the best match above threshold', async () => {
    // sq_candidato is cast to bigint in the query, which the pg driver always
    // returns as a string — real IDs run up to 12 digits (e.g. 280001734029).
    const query = jest.fn().mockResolvedValue([
      { candidatoId: '280001734029', nome: 'Fulano de Tal', similarity: 0.82 },
      { candidatoId: '70000627458', nome: 'Fulano da Silva', similarity: 0.6 },
    ]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    const match = await matcher.findMatch('Fulano de Tal', { cargos: ['Presidente'], uf: 'BR', ano: 2026 });

    expect(match).toEqual({ candidatoId: 280001734029, confidence: 0.82 });
    const [sql, params] = query.mock.calls[0];
    expect(sql).toEqual(
      expect.stringContaining('cubo_fato_candidato'),
    );
    expect(sql).toEqual(expect.stringContaining('sq_candidato'));
    expect(sql).toEqual(expect.stringContaining('nm_urna_candidato'));
    expect(sql).toEqual(expect.stringContaining('ds_cargo'));
    expect(sql).toEqual(expect.stringContaining('sg_uf'));
    expect(params).toEqual(['Fulano de Tal', ['Presidente'], 'BR', 2026]);
  });

  it('matches against any of a joint-race pesquisa\'s cargos, not just one', async () => {
    const query = jest.fn().mockResolvedValue([{ candidatoId: '70000627458', nome: 'Fulano de Tal', similarity: 0.9 }]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    await matcher.findMatch('Fulano de Tal', { cargos: ['Governador', 'Senador'], uf: 'AC', ano: 2026 });

    const [sql, params] = query.mock.calls[0];
    expect(sql).toEqual(expect.stringContaining('ANY'));
    expect(params).toEqual(['Fulano de Tal', ['Governador', 'Senador'], 'AC', 2026]);
  });

  it('returns null when the query finds no candidates', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    const match = await matcher.findMatch('Ninguém Conhecido', { cargos: ['Presidente'], uf: 'BR', ano: 2026 });

    expect(match).toBeNull();
  });

  it('returns null when the best match is below the confidence threshold', async () => {
    const query = jest.fn().mockResolvedValue([{ candidatoId: '70000627458', nome: 'Fulano de Tal', similarity: 0.2 }]);
    const matcher = new PgCandidatoMatcher(fakeDb(query));

    const match = await matcher.findMatch('Fulano de Tal', { cargos: ['Presidente'], uf: 'BR', ano: 2026 });

    expect(match).toBeNull();
  });
});
