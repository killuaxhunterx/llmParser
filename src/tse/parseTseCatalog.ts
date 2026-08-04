import { parse } from 'csv-parse/sync';
import type { Abrangencia } from '../pesquisas/pesquisa.entity';
import type { TseCatalogEntry } from './tseCatalogEntry';

const NULO = '#NULO#';

interface RawRow {
  [column: string]: string;
}

function parseCsv(csvText: string): RawRow[] {
  return parse(csvText, {
    delimiter: ';',
    columns: true,
    relax_quotes: true,
    skip_empty_lines: true,
  }) as RawRow[];
}

function orNull(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === NULO) return null;
  return trimmed;
}

function toDateOnly(value: string | undefined): string | null {
  const withoutSentinel = orNull(value);
  if (withoutSentinel === null) return null;
  return withoutSentinel.split(' ')[0] ?? null;
}

function deriveAbrangencia(sgUf: string, sgUe: string): Abrangencia {
  if (sgUe === 'BR') return 'nacional';
  if (sgUe === sgUf) return 'estadual';
  return 'municipal';
}

function groupJoinedByProtocolo(rows: RawRow[], nameColumn: string): Map<string, string> {
  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    const protocolo = row.NR_PROTOCOLO_REGISTRO;
    const name = orNull(row[nameColumn]);
    if (!protocolo || !name) continue;
    const existing = grouped.get(protocolo) ?? [];
    if (!existing.includes(name)) existing.push(name);
    grouped.set(protocolo, existing);
  }
  const joined = new Map<string, string>();
  for (const [protocolo, names] of grouped) {
    joined.set(protocolo, names.join('; '));
  }
  return joined;
}

/**
 * Parses the TSE's three "Pesquisas Eleitorais" bulk CSVs (main registration,
 * contratante, pagante — each a separate resource, joined here by protocolo)
 * into typed catalog entries. Pure: no I/O, deterministic given the same input text.
 */
export function parseTseCatalog(
  mainCsv: string,
  contratanteCsv: string,
  paganteCsv: string,
): TseCatalogEntry[] {
  const mainRows = parseCsv(mainCsv);
  const contratantesByProtocolo = groupJoinedByProtocolo(parseCsv(contratanteCsv), 'NM_CONTRATANTE');
  const pagantesByProtocolo = groupJoinedByProtocolo(parseCsv(paganteCsv), 'NM_PAGANTE');

  const byProtocolo = new Map<string, TseCatalogEntry>();

  for (const row of mainRows) {
    const protocolo = row.NR_PROTOCOLO_REGISTRO;
    if (!protocolo) continue;

    const instituto = orNull(row.NM_EMPRESA) ?? orNull(row.NM_EMPRESA_FANTASIA) ?? '';
    const sgUf = row.SG_UF ?? '';
    const sgUe = row.SG_UE ?? '';

    byProtocolo.set(protocolo, {
      protocolo,
      instituto,
      contratante: contratantesByProtocolo.get(protocolo) ?? null,
      pagante: pagantesByProtocolo.get(protocolo) ?? null,
      cargo: row.DS_CARGO ?? '',
      uf: sgUf,
      abrangencia: deriveAbrangencia(sgUf, sgUe),
      dataInicioCampo: toDateOnly(row.DT_INICIO_PESQUISA),
      dataFimCampo: toDateOnly(row.DT_FIM_PESQUISA),
      dataRegistro: toDateOnly(row.DT_REGISTRO) ?? '',
    });
  }

  return [...byProtocolo.values()];
}
