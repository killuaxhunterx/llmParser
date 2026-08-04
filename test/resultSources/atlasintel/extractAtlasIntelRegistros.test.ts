import { extractAtlasIntelRegistros } from '../../../src/resultSources/atlasintel/extractAtlasIntelRegistros';

describe('extractAtlasIntelRegistros', () => {
  it('extracts a single registro after a "REGISTRO TSE" label', () => {
    // Modeled on the national-level PDF (BR-08602/2026), confirmed 2026-08-02
    // via pdftotext, docs/research/atlasintel-distribution.md §5.
    const text = 'PERÍODO DE COLETA\n22 a 27 de julho de 2026\n\nREGISTRO TSE\n\nBR-08602/2026\n\nAMOSTRA\n2000 entrevistas';

    expect(extractAtlasIntelRegistros(text)).toEqual(['BR-08602/2026']);
  });

  it('extracts two registros after a "REGISTRO NO TSE" label, in publication order', () => {
    // Modeled on the Rio Grande do Norte PDF, docs/research/atlasintel-distribution.md §5.
    const text = 'PERÍODO DE COLETA\n15 a 20 de julho de 2026\n\nREGISTRO NO TSE\n\nRN-04754/2026\nBR-07335/2026\n\nMARGEM DE ERRO';

    expect(extractAtlasIntelRegistros(text)).toEqual(['RN-04754/2026', 'BR-07335/2026']);
  });

  it('returns nothing when no registro label is present', () => {
    expect(extractAtlasIntelRegistros('some unrelated PDF text with no methodology section')).toEqual([]);
  });
});
