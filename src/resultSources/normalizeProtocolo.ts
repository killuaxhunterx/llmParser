/**
 * The TSE's own bulk CSV stores NR_PROTOCOLO_REGISTRO with no separators
 * (e.g. "AC007182026"), while every result source renders it with a hyphen
 * and slash in prose/PDFs (e.g. "AC-00718/2026"). Both forms carry the same
 * UF + 5-digit-number + year, so stripping non-alphanumeric characters gives
 * a canonical key for comparing the two.
 */
export function normalizeProtocolo(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}
