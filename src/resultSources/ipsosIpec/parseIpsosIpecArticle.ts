export interface IpsosIpecArticle {
  pdfUrl: string;
  protocolos: string[];
}

const PDF_URL_PATTERN = /href="(https:\/\/www\.ipsos\.com\/sites\/default\/files\/[^"]+?\.pdf)"/i;

// Article body states the registro(s) as "...protocolo Nº CE-05739/2026..."
// (regional) and/or "...protocolo Nº BR-07235/2026..." (national), the
// hyphen sometimes dropped or replaced with a line break inside the PDF but
// present in the article HTML. See docs/research/ipec-distribution.md §4.
const REGISTRO_PATTERN = /protocolo\s+n[ºo]\s*([A-Z]{2})[\s-]*(\d{5})\/(\d{4})/gi;

/**
 * Extracts the PDF link and registro(s) from an Ipsos-Ipec article page.
 * Pure: no I/O. Returns null only when no PDF link is found at all; an
 * article with a PDF but no registro (e.g. an attitudinal/approval poll
 * fielded before the TSE's 2026 mandatory-registration date, or outside the
 * TSE's registration scope entirely) yields an empty protocolos array
 * instead, so the adapter can distinguish "nothing to ingest" from "no
 * registro on this otherwise-real poll."
 */
export function parseIpsosIpecArticle(html: string): IpsosIpecArticle | null {
  const pdfMatch = PDF_URL_PATTERN.exec(html);
  if (!pdfMatch) return null;

  const protocolos = new Set<string>();
  for (const match of html.matchAll(REGISTRO_PATTERN)) {
    protocolos.add(`${match[1]}-${match[2]}/${match[3]}`);
  }

  return { pdfUrl: pdfMatch[1] as string, protocolos: [...protocolos] };
}
