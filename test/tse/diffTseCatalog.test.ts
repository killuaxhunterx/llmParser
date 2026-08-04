import { diffTseCatalog } from '../../src/tse/diffTseCatalog';
import type { TseCatalogEntry } from '../../src/tse/tseCatalogEntry';

function entry(protocolo: string): TseCatalogEntry {
  return {
    protocolo,
    instituto: 'Instituto',
    contratante: null,
    pagante: null,
    cargo: 'Presidente',
    uf: 'BR',
    abrangencia: 'nacional',
    dataInicioCampo: '2026-01-01',
    dataFimCampo: '2026-01-05',
    dataRegistro: '2026-01-06',
  };
}

describe('diffTseCatalog', () => {
  it('returns every entry when the known set is empty (first run / backfill)', () => {
    const catalog = [entry('BR001'), entry('BR002')];

    const result = diffTseCatalog(new Set(), catalog);

    expect(result.map((e) => e.protocolo).sort()).toEqual(['BR001', 'BR002']);
  });

  it('returns nothing new when every protocolo is already known', () => {
    const catalog = [entry('BR001'), entry('BR002')];

    const result = diffTseCatalog(new Set(['BR001', 'BR002']), catalog);

    expect(result).toEqual([]);
  });

  it('returns only the unknown protocolos', () => {
    const catalog = [entry('BR001'), entry('BR002'), entry('BR003')];

    const result = diffTseCatalog(new Set(['BR001']), catalog);

    expect(result.map((e) => e.protocolo).sort()).toEqual(['BR002', 'BR003']);
  });

  it('is idempotent when the same catalog snapshot lists a protocolo twice', () => {
    const catalog = [entry('BR001'), entry('BR001')];

    const result = diffTseCatalog(new Set(), catalog);

    expect(result).toHaveLength(1);
  });
});
