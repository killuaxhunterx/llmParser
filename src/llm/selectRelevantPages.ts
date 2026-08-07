// Some pesquisa result PDFs run to 90+ pages of demographic crosstabs,
// historical evolution charts, and editorial commentary around a handful of
// pages that actually carry quesito data — large enough (base64-encoded,
// sent as a vision input) to exceed the LLM's context window on their own.
// Keeping only pages whose text names a quesito type cuts that down
// dramatically while still catching every real quesito page.
//
// Deliberately not derived from openAiLlmExtractor's RESPONSE_SCHEMA tipo
// enum ('estimulada' | 'espontanea' | 'rejeicao' | 'segundo_turno_cenario')
// — these are how a PDF page's own printed heading reads (e.g. "SEGUNDO
// TURNO: X vs Y"), not the API's internal tipo values. Keep both in sync by
// hand if a new quesito type is added.
const QUESITO_KEYWORDS = ['ESTIMULADA', 'ESPONTANEA', 'REJEICAO', 'SEGUNDO TURNO'];

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();
}

/**
 * Returns the 0-indexed pages (in order) whose text mentions a quesito
 * type. Falls back to every page when none match, rather than risk
 * silently sending an empty document — an unrecognised layout should
 * degrade to "send everything", the pre-filtering behaviour, not to
 * "send nothing".
 */
export function selectRelevantPages(pageTexts: readonly string[]): number[] {
  const matched = pageTexts
    .map((text, index) => (QUESITO_KEYWORDS.some((keyword) => normalize(text).includes(keyword)) ? index : -1))
    .filter((index) => index !== -1);

  return matched.length > 0 ? matched : pageTexts.map((_, index) => index);
}
