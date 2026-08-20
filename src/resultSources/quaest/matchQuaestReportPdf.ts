export interface QuaestPdfCandidate {
  uf: string | null;
  url: string;
  publishedAt: Date;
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
