import { matchToPesquisa } from '../../src/resultSources/matchToPesquisa';

describe('matchToPesquisa', () => {
  const pendingPesquisas = [{ protocolo: 'AC007182026', id: 1 }, { protocolo: 'BR086022026', id: 2 }];

  it('matches a candidate whose external-format protocolo normalizes to a known pesquisa', () => {
    const match = matchToPesquisa({ protocolo: 'BR-08602/2026' }, pendingPesquisas);

    expect(match).toEqual({ protocolo: 'BR086022026', id: 2 });
  });

  it('returns null when no pending pesquisa has a matching protocolo', () => {
    const match = matchToPesquisa({ protocolo: 'SP-01234/2026' }, pendingPesquisas);

    expect(match).toBeNull();
  });

  it('returns null against an empty pending list', () => {
    expect(matchToPesquisa({ protocolo: 'AC-00718/2026' }, [])).toBeNull();
  });
});
