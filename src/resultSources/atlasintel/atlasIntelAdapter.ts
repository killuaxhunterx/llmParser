import pdfParse from 'pdf-parse';
import { extractAtlasIntelRegistros } from './extractAtlasIntelRegistros';
import { parseAtlasIntelPolls, type AtlasIntelPoll } from './parseAtlasIntelPolls';
import type { ResultCandidate, ResultSourceAdapter } from '../resultCandidate';

// The three /polls/* listing pages together cover AtlasIntel's whole visible
// archive — no pagination exists (see docs/research/atlasintel-distribution.md §4).
const LISTING_URLS = [
  'https://atlasintel.org/polls/exclusive-polls',
  'https://atlasintel.org/polls/general-release-polls',
  'https://atlasintel.org/polls/latam-pulse',
];

async function fetchListing(url: string): Promise<AtlasIntelPoll[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`AtlasIntel adapter: HTTP ${response.status} fetching ${url}`);
  }
  return parseAtlasIntelPolls(await response.text());
}

async function fetchPollRegistros(poll: AtlasIntelPoll): Promise<ResultCandidate[]> {
  const response = await fetch(poll.pdfUrl);
  if (!response.ok) {
    throw new Error(`AtlasIntel adapter: HTTP ${response.status} fetching ${poll.pdfUrl}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const { text } = await pdfParse(buffer);

  return extractAtlasIntelRegistros(text).map((protocolo) => ({
    protocolo,
    pdfUrl: poll.pdfUrl,
    sourceName: 'atlasintel' as const,
    publishedAt: poll.publishedAt,
  }));
}

/**
 * Thin I/O wrapper: polls AtlasIntel's own three listing pages for new polls
 * (by publish date) and, for each, downloads its PDF and extracts the
 * registro(s) from the PDF text — the registro isn't present in the listing
 * payload itself. All structural parsing lives in the pure
 * parseAtlasIntelPolls and extractAtlasIntelRegistros.
 */
export function createAtlasIntelAdapter(): ResultSourceAdapter {
  return {
    sourceName: 'atlasintel',
    async discoverCandidates(after) {
      const listings = await Promise.all(LISTING_URLS.map(fetchListing));

      const byId = new Map<number, AtlasIntelPoll>();
      for (const poll of listings.flat()) {
        byId.set(poll.id, poll);
      }

      const newPolls = [...byId.values()].filter((poll) => poll.publishedAt.getTime() > after.getTime());
      const candidateLists = await Promise.all(newPolls.map(fetchPollRegistros));
      return candidateLists.flat();
    },
  };
}
