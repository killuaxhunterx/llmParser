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
  // Matches pesquisas covering this cargo — including joint-race pesquisas
  // whose stored cargo is a comma-joined list (e.g. "Governador, Senador"
  // matches a cargo filter of "Senador"), not string equality. See ADR-0001.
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
  // dataDivulgacao is the source's reported publish date (candidate.publishedAt)
  // — optional so callers without one (e.g. tests) aren't forced to supply it.
  markMatched(protocolo: string, fonteResultado: FonteResultado, pdfUrl: string, dataDivulgacao?: Date): Promise<void>;
  findByProtocolo(protocolo: string): Promise<Pesquisa | null>;
  // Pesquisas already matched to this source but still missing data_divulgacao
  // — the backfill target pool. See backfillDataDivulgacao.
  findMissingDataDivulgacao(fonteResultado: FonteResultado): Promise<PendingPesquisa[]>;
  // Sets data_divulgacao directly, without touching status/fonteResultado/pdfUrl
  // — used by backfillDataDivulgacao, which only ever fills in this one field
  // on an already-matched pesquisa.
  setDataDivulgacao(protocolo: string, dataDivulgacao: Date): Promise<void>;
  findMany(filters: PesquisaFilters): Promise<Pesquisa[]>;
  // pending_extraction (never attempted) and failed (attempted, didn't work
  // last time) — both are due for an extraction attempt on the daily run.
  findRetryable(): Promise<PendingPesquisa[]>;
  markFailed(protocolo: string, reason: string): Promise<void>;
  findFailed(): Promise<Pesquisa[]>;
  // Resets a failed pesquisa back to pending_extraction so the next
  // scheduled run picks it up sooner than waiting for its own retry cycle.
  // Returns false when protocolo doesn't match a currently-failed pesquisa,
  // so the caller can 404.
  retryFailed(protocolo: string): Promise<boolean>;
}
