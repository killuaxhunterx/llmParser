import AdmZip from 'adm-zip';
import { parseTseCatalog } from './parseTseCatalog';
import type { TseCatalogEntry } from './tseCatalogEntry';

const BASE_URL = 'https://cdn.tse.jus.br/estatistica/sead/odsele/pesquisa_eleitoral';

function zipUrl(resource: 'pesquisa_eleitoral' | 'pesquisa_contratante' | 'pesquisa_pagante', year: number): string {
  return `${BASE_URL}/${resource}_${year}.zip`;
}

/**
 * Merges every per-UF CSV entry in the zip into a single national CSV text
 * (one header line, followed by every file's data lines) — for years whose
 * zip publishes no national roll-up at all (e.g. 2016: only
 * pesquisa_eleitoral_2016_<UF>.csv files plus a LEIAME.pdf). Returns null
 * when there are no CSV entries to merge.
 */
function synthesizeNationalCsv(entries: AdmZip.IZipEntry[]): string | null {
  const csvEntries = entries.filter((e) => e.entryName.toUpperCase().endsWith('.CSV'));
  let header: string | null = null;
  const bodyLines: string[] = [];
  for (const entry of csvEntries) {
    const lines = entry
      .getData()
      .toString('latin1')
      .split(/\r?\n/)
      .filter((line) => line.length > 0);
    if (lines.length === 0) continue;
    header ??= lines[0] ?? null;
    bodyLines.push(...lines.slice(1));
  }
  return header === null ? null : [header, ...bodyLines].join('\n');
}

/**
 * Downloads a TSE bulk-data zip and extracts its national CSV — the union of
 * every UF's rows, so the per-UF files in the same zip don't need to be
 * fetched separately. The CSV bytes are Latin-1 encoded, as published.
 *
 * The national entry's naming isn't consistent across years: most years
 * publish it as "_BRASIL.csv"; 2018 publishes it only as "_BR.csv" (its
 * "_BRASIL.csv" doesn't exist); 2016 publishes no national entry at all,
 * only one CSV per UF. All three are handled here rather than treating an
 * inconsistently-named or missing national file as "no dataset published
 * this year".
 */
async function downloadBrasilCsv(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();

  const nationalEntry =
    entries.find((e) => e.entryName.toUpperCase().endsWith('_BRASIL.CSV')) ??
    entries.find((e) => e.entryName.toUpperCase().endsWith('_BR.CSV'));
  if (nationalEntry) {
    return nationalEntry.getData().toString('latin1');
  }

  const synthesized = synthesizeNationalCsv(entries);
  if (synthesized === null) {
    throw new Error(`No _BRASIL.csv, _BR.csv, or per-UF CSV entries found in ${url}`);
  }
  return synthesized;
}

/**
 * Thin I/O wrapper around the TSE's three bulk "Pesquisas Eleitorais"
 * datasets (registration, contratante, pagante) for a given election year.
 * All parsing/joining logic lives in the pure parseTseCatalog.
 */
export async function fetchTseCatalog(year = 2026): Promise<TseCatalogEntry[]> {
  const [mainCsv, contratanteCsv, paganteCsv] = await Promise.all([
    downloadBrasilCsv(zipUrl('pesquisa_eleitoral', year)),
    downloadBrasilCsv(zipUrl('pesquisa_contratante', year)),
    downloadBrasilCsv(zipUrl('pesquisa_pagante', year)),
  ]);
  return parseTseCatalog(mainCsv, contratanteCsv, paganteCsv);
}
