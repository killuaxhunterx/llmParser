import type { PesquisaFilters } from './pesquisasStore';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ParsePesquisaFiltersResult = { filters: PesquisaFilters } | { error: string };

/**
 * Parses and validates GET /pesquisas' query-string filters (cargo, uf,
 * from, to, candidato_id) into the typed shape PesquisasStore.findMany
 * expects. Pure — Express's req.query is passed in as a plain object so
 * this can be unit-tested without an HTTP layer.
 */
export function parsePesquisaFilters(query: Record<string, unknown>): ParsePesquisaFiltersResult {
  const filters: PesquisaFilters = {};

  if (query.cargo !== undefined) {
    if (typeof query.cargo !== 'string' || query.cargo.length === 0) {
      return { error: 'cargo must be a non-empty string' };
    }
    filters.cargo = query.cargo;
  }

  if (query.uf !== undefined) {
    if (typeof query.uf !== 'string' || query.uf.length === 0) {
      return { error: 'uf must be a non-empty string' };
    }
    filters.uf = query.uf;
  }

  if (query.from !== undefined) {
    if (typeof query.from !== 'string' || !DATE_PATTERN.test(query.from)) {
      return { error: 'from must be a YYYY-MM-DD date' };
    }
    filters.from = query.from;
  }

  if (query.to !== undefined) {
    if (typeof query.to !== 'string' || !DATE_PATTERN.test(query.to)) {
      return { error: 'to must be a YYYY-MM-DD date' };
    }
    filters.to = query.to;
  }

  if (query.candidato_id !== undefined) {
    const candidatoId = Number(query.candidato_id);
    if (!Number.isInteger(candidatoId)) {
      return { error: 'candidato_id must be an integer' };
    }
    filters.candidatoId = candidatoId;
  }

  return { filters };
}
