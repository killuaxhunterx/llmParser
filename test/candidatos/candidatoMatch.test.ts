import { pickBestCandidatoMatch } from '../../src/candidatos/candidatoMatch';

describe('pickBestCandidatoMatch', () => {
  it('returns null when no candidates are found', () => {
    expect(pickBestCandidatoMatch([])).toBeNull();
  });

  it('returns the top candidate when its similarity is at or above the confidence threshold', () => {
    const match = pickBestCandidatoMatch([
      { candidatoId: 42, nome: 'Fulano de Tal', similarity: 0.82 },
      { candidatoId: 7, nome: 'Fulano da Silva', similarity: 0.6 },
    ]);

    expect(match).toEqual({ candidatoId: 42, confidence: 0.82 });
  });

  it('returns null when the top candidate is below the confidence threshold', () => {
    const match = pickBestCandidatoMatch([{ candidatoId: 42, nome: 'Fulano de Tal', similarity: 0.2 }]);

    expect(match).toBeNull();
  });
});
