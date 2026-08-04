// AtlasIntel's PDFs state the registro(s) right after a "REGISTRO TSE" or
// "REGISTRO NO TSE" label, one per line, e.g.:
//   REGISTRO TSE
//
//   BR-08602/2026
// or, for a poll covering both a state and national scenario:
//   REGISTRO NO TSE
//
//   RN-04754/2026
//   BR-07335/2026
// See docs/research/atlasintel-distribution.md §5.
const REGISTRO_BLOCK_PATTERN = /REGISTRO(?:\s+NO)?\s+TSE\s*((?:\s*[A-Z]{2}-\d{5}\/\d{4}\s*)+)/gi;
const PROTOCOLO_PATTERN = /[A-Z]{2}-\d{5}\/\d{4}/g;

/**
 * Extracts the TSE registro(s) following the "REGISTRO TSE" / "REGISTRO NO
 * TSE" label from an AtlasIntel PDF's plain text. Pure: no I/O, no PDF
 * parsing — operates on text already extracted from the PDF (see
 * atlasIntelAdapter for the I/O side). Some polls carry more than one
 * registro (a state scenario plus a national one) sharing the same PDF.
 */
export function extractAtlasIntelRegistros(pdfText: string): string[] {
  const registros = new Set<string>();

  for (const blockMatch of pdfText.matchAll(REGISTRO_BLOCK_PATTERN)) {
    const block = blockMatch[1] ?? '';
    for (const protocoloMatch of block.matchAll(PROTOCOLO_PATTERN)) {
      registros.add(protocoloMatch[0]);
    }
  }

  return [...registros];
}
