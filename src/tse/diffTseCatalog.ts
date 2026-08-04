import type { TseCatalogEntry } from './tseCatalogEntry';

/**
 * Returns the catalog entries whose protocolo isn't already known — the
 * new/updated registrations a discovery run should persist. Pure: dedupes
 * repeated protocolos within the same catalog snapshot too, so a run is
 * idempotent regardless of upstream duplication.
 */
export function diffTseCatalog(
  knownProtocolos: ReadonlySet<string>,
  catalog: readonly TseCatalogEntry[],
): TseCatalogEntry[] {
  const byProtocolo = new Map<string, TseCatalogEntry>();
  for (const entry of catalog) {
    if (knownProtocolos.has(entry.protocolo)) continue;
    byProtocolo.set(entry.protocolo, entry);
  }
  return [...byProtocolo.values()];
}
