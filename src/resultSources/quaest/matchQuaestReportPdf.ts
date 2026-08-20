import { extractQuaestUfFromPdfUrl } from './quaestUfAliases';

export interface QuaestPdfCandidate {
  uf: string | null;
  url: string;
  publishedAt: Date;
}

export interface QuaestRelatorio {
  id: number;
  date: string;
  featured_media: number;
}

export interface QuaestMedia {
  id: number;
  source_url: string;
  mime_type: string;
}

export interface RejectedQuaestMedia {
  relatorioId: number;
  mediaId: number;
  mimeType: string;
}

export interface QuaestPdfCandidatesResult {
  candidates: QuaestPdfCandidate[];
  rejected: RejectedQuaestMedia[];
}

const PDF_MIME_TYPE = 'application/pdf';

/**
 * True only for a real PDF's mime type. Quaest's relatorios/media collection
 * has been observed serving image mime types (image/png, image/jpeg) instead
 * of a PDF for some reports (issue #4) — those must never become a
 * QuaestPdfCandidate, since nothing downstream can extract text from an image.
 */
export function isPdfMimeType(mimeType: string): boolean {
  return mimeType === PDF_MIME_TYPE;
}

/**
 * Joins each relatorio to its featured media item, splitting the result into
 * PDF candidates for matchQuaestReportPdf and the media rejected for not
 * actually being a PDF (issue #4 — Quaest's relatorios/media collection has
 * been observed serving image mime types instead). Pure: no I/O, no
 * logging — the caller (the adapter, which does I/O) logs each rejection.
 */
export function joinQuaestRelatoriosToPdfCandidates(
  relatorios: readonly QuaestRelatorio[],
  media: readonly QuaestMedia[],
): QuaestPdfCandidatesResult {
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const candidates: QuaestPdfCandidate[] = [];
  const rejected: RejectedQuaestMedia[] = [];

  for (const relatorio of relatorios) {
    const mediaItem = mediaById.get(relatorio.featured_media);
    if (!mediaItem) continue;

    if (!isPdfMimeType(mediaItem.mime_type)) {
      rejected.push({ relatorioId: relatorio.id, mediaId: mediaItem.id, mimeType: mediaItem.mime_type });
      continue;
    }

    candidates.push({
      uf: extractQuaestUfFromPdfUrl(mediaItem.source_url),
      url: mediaItem.source_url,
      publishedAt: new Date(relatorio.date),
    });
  }

  return { candidates, rejected };
}

export interface QuaestReportMention {
  uf: string;
  postPublishedAt: Date;
}

// See issue #26: the only non-exact-match join in the whole pipeline, so it
// must stay tight. Quaest's own reports for a given state historically
// cluster within a day or two of the announcing blog post (docs/research/quaest-distribution.md
// §2/§4); three days each side is generous enough to absorb upload lag
// without reaching into a different month's report for the same state.
export const JOIN_WINDOW_DAYS = 3;
export const JOIN_WINDOW_MS = JOIN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/**
 * Conservative join between a Quaest blog post's state mention and the
 * separate `relatorios`/media PDF collection — there is no shared id linking
 * the two WordPress collections (docs/research/quaest-distribution.md §2).
 * Pure: no I/O, no logging. Matches by UF (parsed from the PDF filename by
 * the caller) plus this tight publish-date window, and returns null whenever
 * the qualifying candidate count isn't exactly one — a wrong guess here would
 * silently attach an LLM extraction to the wrong pesquisa, so ambiguity is
 * always treated as "no match" rather than picked arbitrarily.
 */
export function matchQuaestReportPdf(
  mention: QuaestReportMention,
  candidates: readonly QuaestPdfCandidate[],
): QuaestPdfCandidate | null {
  const qualifying = candidates.filter(
    (candidate) =>
      candidate.uf === mention.uf && Math.abs(candidate.publishedAt.getTime() - mention.postPublishedAt.getTime()) <= JOIN_WINDOW_MS,
  );

  return qualifying.length === 1 ? (qualifying[0] as QuaestPdfCandidate) : null;
}
