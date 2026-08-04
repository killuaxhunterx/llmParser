import { parsePesquisaFilters } from '../../src/pesquisas/parsePesquisaFilters';

describe('parsePesquisaFilters', () => {
  it('returns empty filters when the query has none of the recognized params', () => {
    expect(parsePesquisaFilters({})).toEqual({ filters: {} });
  });

  it('parses cargo alone', () => {
    expect(parsePesquisaFilters({ cargo: 'Presidente' })).toEqual({ filters: { cargo: 'Presidente' } });
  });

  it('parses uf alone', () => {
    expect(parsePesquisaFilters({ uf: 'SP' })).toEqual({ filters: { uf: 'SP' } });
  });

  it('parses a from/to date range', () => {
    expect(parsePesquisaFilters({ from: '2026-01-01', to: '2026-06-30' })).toEqual({
      filters: { from: '2026-01-01', to: '2026-06-30' },
    });
  });

  it('parses candidato_id as an integer', () => {
    expect(parsePesquisaFilters({ candidato_id: '42' })).toEqual({ filters: { candidatoId: 42 } });
  });

  it('parses every filter in combination', () => {
    expect(
      parsePesquisaFilters({
        cargo: 'Presidente',
        uf: 'SP',
        from: '2026-01-01',
        to: '2026-06-30',
        candidato_id: '42',
      }),
    ).toEqual({
      filters: { cargo: 'Presidente', uf: 'SP', from: '2026-01-01', to: '2026-06-30', candidatoId: 42 },
    });
  });

  it('rejects a non-integer candidato_id', () => {
    expect(parsePesquisaFilters({ candidato_id: 'not-a-number' })).toEqual({
      error: 'candidato_id must be an integer',
    });
  });

  it('rejects a malformed from date', () => {
    expect(parsePesquisaFilters({ from: '2026/01/01' })).toEqual({ error: 'from must be a YYYY-MM-DD date' });
  });

  it('rejects a malformed to date', () => {
    expect(parsePesquisaFilters({ to: 'not-a-date' })).toEqual({ error: 'to must be a YYYY-MM-DD date' });
  });

  it('rejects an empty cargo', () => {
    expect(parsePesquisaFilters({ cargo: '' })).toEqual({ error: 'cargo must be a non-empty string' });
  });

  it('rejects an empty uf', () => {
    expect(parsePesquisaFilters({ uf: '' })).toEqual({ error: 'uf must be a non-empty string' });
  });
});
