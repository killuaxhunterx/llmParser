import { extractQuaestProtocolos } from './extractQuaestProtocolos';
import { matchQuaestReportPdf, type QuaestPdfCandidate } from './matchQuaestReportPdf';
import { extractQuaestUfMentionsInTitle } from './quaestUfAliases';
import type { ResultCandidate } from '../resultCandidate';

export interface QuaestPost {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
}

/**
 * Joins Quaest blog posts (the only place the protocolo appears, see
 * extractQuaestProtocolos) to the separate relatorios/media PDF collection
 * (see matchQuaestReportPdf) to produce result candidates. Pure: no I/O.
 *
 * A protocolo is attached to a state's matched PDF when its own UF prefix
 * matches that state, or — only when the post names exactly one state — when
 * it's a national-scope BR-xxxxx/2026 protocolo, since there's nothing to
 * disambiguate a bundled BR protocolo when only one state is in play. A post
 * naming several states (a real, common Quaest pattern — e.g. "eleições no
 * Rio Grande do Sul, Goiás e Ceará") never attaches a BR-xxxxx protocolo,
 * since it can't be safely attributed to one of several states sharing the
 * same post — dropped rather than guessed. The same conservatism protects a
 * single-state post too: a protocolo whose UF prefix names a *different*
 * state than the one in the title (title parsing having missed a second
 * state, say) is likewise dropped, never attached to the wrong PDF.
 */
export function parseQuaestPosts(posts: readonly QuaestPost[], pdfCandidates: readonly QuaestPdfCandidate[]): ResultCandidate[] {
  const candidates: ResultCandidate[] = [];

  for (const post of posts) {
    const protocolos = extractQuaestProtocolos(post.content.rendered);
    if (protocolos.length === 0) continue;

    const ufs = extractQuaestUfMentionsInTitle(post.title.rendered);
    if (ufs.length === 0) continue;

    const publishedAt = new Date(post.date);
    const singleState = ufs.length === 1;

    for (const uf of ufs) {
      const pdf = matchQuaestReportPdf({ uf, postPublishedAt: publishedAt }, pdfCandidates);
      if (!pdf) continue;

      const attachedProtocolos = protocolos.filter(
        (protocolo) => protocolo.startsWith(`${uf}-`) || (singleState && protocolo.startsWith('BR-')),
      );
      for (const protocolo of attachedProtocolos) {
        candidates.push({ protocolo, pdfUrl: pdf.url, sourceName: 'quaest', publishedAt });
      }
    }
  }

  return candidates;
}
