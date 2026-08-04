import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import type { FonteResultado, Pesquisa } from './pesquisa.entity';

export interface PendingPesquisa {
  id: number;
  protocolo: string;
}

// All filters are optional and combine with AND. from/to bound
// dataInicioCampo (the poll's field-work start date) inclusively —
// pesquisas with no dataInicioCampo recorded never match a from/to filter.
export interface PesquisaFilters {
  cargo?: string;
  uf?: string;
  from?: string;
  to?: string;
  candidatoId?: number;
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
  findMany(filters: PesquisaFilters): Promise<Pesquisa[]>;
}
