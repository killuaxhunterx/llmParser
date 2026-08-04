import AdmZip from 'adm-zip';
import { parseTseCatalog } from './parseTseCatalog';
import type { TseCatalogEntry } from './tseCatalogEntry';

const BASE_URL = 'https://cdn.tse.jus.br/estatistica/sead/odsele/pesquisa_eleitoral';

function zipUrl(resource: 'pesquisa_eleitoral' | 'pesquisa_contratante' | 'pesquisa_pagante', year: number): string {
  return `${BASE_URL}/${resource}_${year}.zip`;
}

/**
 * Downloads a TSE bulk-data zip and extracts its national ("_BRASIL.csv")
 * entry — the union of every UF's rows, so the per-UF files in the same zip
 * don't need to be fetched separately. The CSV bytes are Latin-1 encoded, as
 * published.
 */
async function downloadBrasilCsv(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const zip = new AdmZip(buffer);
  const entry = zip.getEntries().find((e) => e.entryName.toUpperCase().endsWith('_BRASIL.CSV'));
  if (!entry) {
    throw new Error(`No _BRASIL.csv entry found in ${url}`);
  }
  return entry.getData().toString('latin1');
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
