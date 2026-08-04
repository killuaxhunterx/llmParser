import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import type { FonteResultado, Pesquisa } from './pesquisa.entity';

export interface PendingPesquisa {
  id: number;
  protocolo: string;
}

/**
 * Narrow persistence surface the discovery/matching/extraction pipeline
 * depends on — kept minimal so it can be faked in tests without a real
 * database, matching the existing Queryable convention.
 */
export interface PesquisasStore {
  knownProtocolos(): Promise<Set<string>>;
  upsertRegistrations(entries: readonly TseCatalogEntry[]): Promise<void>;
  findPendingResult(): Promise<PendingPesquisa[]>;
  markMatched(protocolo: string, fonteResultado: FonteResultado, pdfUrl: string): Promise<void>;
  findByProtocolo(protocolo: string): Promise<Pesquisa | null>;
  markExtracted(protocolo: string): Promise<void>;
}
