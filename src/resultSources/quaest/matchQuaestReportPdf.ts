import { extractQuaestUfFromPdfUrl } from './quaestUfAliases';

export interface QuaestPdfCandidate {
  uf: string | null;
  url: string;
  publishedAt: Date;
}

export interface QuaestRelatorio {
  id: number;
  date: string;
}

export interface QuaestMedia {
  id: number;
  post: number;
  source_url: string;
  mime_type: string;
}

export interface RejectedQuaestRelatorio {
  relatorioId: number;
  pdfAttachmentCount: number;
}

export interface QuaestPdfCandidatesResult {
  candidates: QuaestPdfCandidate[];
  rejected: RejectedQuaestRelatorio[];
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
 * Joins each relatorio to its media attachments (fetched by the caller via
 * WordPress's `?parent=<relatorio id>`, not `featured_media` — the featured
 * image is only the report's cover thumbnail; the real PDF is a sibling
 * attachment with no other link to the relatorio, issue #6) and picks out
 * the one that's an actual PDF (issue #4 — some attachments are images).
 * A relatorio whose attachments contain anything other than exactly one PDF
 * is rejected rather than guessed at: zero means no report was ever
 * attached, more than one means there's no reliable way to tell which
 * attachment is the real report. Pure: no I/O, no logging — the caller (the
 * adapter, which does I/O) logs each rejection.
 */
export function joinQuaestRelatoriosToPdfCandidates(
  relatorios: readonly QuaestRelatorio[],
  media: readonly QuaestMedia[],
): QuaestPdfCandidatesResult {
  const mediaByRelatorio = new Map<number, QuaestMedia[]>();
  for (const item of media) {
    const attachments = mediaByRelatorio.get(item.post) ?? [];
    attachments.push(item);
    mediaByRelatorio.set(item.post, attachments);
  }

  const candidates: QuaestPdfCandidate[] = [];
  const rejected: RejectedQuaestRelatorio[] = [];

  for (const relatorio of relatorios) {
    const attachments = mediaByRelatorio.get(relatorio.id) ?? [];
    const pdfAttachments = attachments.filter((item) => isPdfMimeType(item.mime_type));

    if (pdfAttachments.length !== 1) {
      rejected.push({ relatorioId: relatorio.id, pdfAttachmentCount: pdfAttachments.length });
      continue;
    }

    const pdf = pdfAttachments[0] as QuaestMedia;
    candidates.push({
      uf: extractQuaestUfFromPdfUrl(pdf.source_url),
      url: pdf.source_url,
      publishedAt: new Date(relatorio.date),
    });
  }

  return { candidates, rejected };
}

export interface QuaestReportMention {
  uf: string;
  postPublishedAt: Date;
}

export type QuaestReportMatchOutcome = { matched: true; pdf: QuaestPdfCandidate } | { matched: false; candidateCount: number };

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
 * the caller) plus this tight publish-date window, and reports "no match"
 * whenever the qualifying candidate count isn't exactly one — a wrong guess
 * here would silently attach an LLM extraction to the wrong pesquisa, so
 * ambiguity is always treated as "no match" rather than picked arbitrarily.
 * `candidateCount` on a "no match" outcome lets the caller (ultimately the
 * adapter, which does I/O) log why — 0 means no report was ever published
 * in the window, 2+ means an unresolved ambiguity (issue #5).
 */
export function matchQuaestReportPdf(mention: QuaestReportMention, candidates: readonly QuaestPdfCandidate[]): QuaestReportMatchOutcome {
  const qualifying = candidates.filter(
    (candidate) =>
      candidate.uf === mention.uf && Math.abs(candidate.publishedAt.getTime() - mention.postPublishedAt.getTime()) <= JOIN_WINDOW_MS,
  );

  return qualifying.length === 1 ? { matched: true, pdf: qualifying[0] as QuaestPdfCandidate } : { matched: false, candidateCount: qualifying.length };
}
