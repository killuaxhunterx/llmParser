const PROTOCOLO_PATTERN = /\b([A-Z]{2}-\d{5}\/\d{4})\b/g;

/**
 * Extracts every TSE protocolo mentioned in a Quaest blog post body. Pure: no
 * I/O. The registro lives only in the post's own text — Quaest's report PDFs
 * are image-heavy slide decks with no extractable registro text at all
 * (docs/research/quaest-distribution.md §4, issue #26).
 */
export function extractQuaestProtocolos(html: string): string[] {
  return [...new Set([...html.matchAll(PROTOCOLO_PATTERN)].map((match) => match[1] as string))];
}
