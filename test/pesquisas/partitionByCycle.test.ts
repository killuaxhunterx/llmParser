import { partitionByCycle } from '../../src/pesquisas/partitionByCycle';
import type { PendingPesquisa } from '../../src/pesquisas/pesquisasStore';

function pending(id: number, protocolo: string): PendingPesquisa {
  return { id, protocolo };
}

describe('partitionByCycle', () => {
  it('splits pesquisas into the current cycle and everything historical, by protocolo year', () => {
    const pesquisas = [pending(1, 'BR086022026'), pending(2, 'SP012342014'), pending(3, 'RJ099992026'), pending(4, 'MG011112018')];

    const result = partitionByCycle(pesquisas, 2026);

    expect(result.currentCycle.map((p) => p.protocolo)).toEqual(['BR086022026', 'RJ099992026']);
    expect(result.historical.map((p) => p.protocolo)).toEqual(['SP012342014', 'MG011112018']);
  });

  it('handles an all-current-cycle input', () => {
    const pesquisas = [pending(1, 'BR086022026')];

    const result = partitionByCycle(pesquisas, 2026);

    expect(result.currentCycle).toHaveLength(1);
    expect(result.historical).toEqual([]);
  });

  it('handles an all-historical input', () => {
    const pesquisas = [pending(1, 'BR086022012')];

    const result = partitionByCycle(pesquisas, 2026);

    expect(result.currentCycle).toEqual([]);
    expect(result.historical).toHaveLength(1);
  });

  it('handles an empty input', () => {
    expect(partitionByCycle([], 2026)).toEqual({ currentCycle: [], historical: [] });
  });
});
