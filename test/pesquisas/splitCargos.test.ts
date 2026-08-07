import { splitCargos } from '../../src/pesquisas/splitCargos';

describe('splitCargos', () => {
  it('returns a single-element array for a one-cargo pesquisa', () => {
    expect(splitCargos('Presidente')).toEqual(['Presidente']);
  });

  it('splits a comma-joined multi-cargo pesquisa, trimming each entry', () => {
    expect(splitCargos('Governador, Senador')).toEqual(['Governador', 'Senador']);
  });

  it('trims entries even without a space after the comma', () => {
    expect(splitCargos('Governador,Senador')).toEqual(['Governador', 'Senador']);
  });
});
