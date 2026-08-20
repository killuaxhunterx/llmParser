// Normalized (accent-stripped, letters-only, uppercase) state-name aliases
// used to recognize which UF a Quaest post title or report filename refers
// to. Full names cover every UF; a handful of two-letter codes are added
// only where a real filename was observed to use one instead of the full
// name (RS, SP, MG, RJ — docs/research/quaest-distribution.md §2), plus the
// informal "Minas" short form observed in a real title (§4). Never guess: a
// UF this table can't find is simply absent from the result, not a wrong one.
const RAW_ALIASES: ReadonlyArray<{ uf: string; alias: string }> = [
  { uf: 'AC', alias: 'ACRE' },
  { uf: 'AL', alias: 'ALAGOAS' },
  { uf: 'AP', alias: 'AMAPA' },
  { uf: 'AM', alias: 'AMAZONAS' },
  { uf: 'BA', alias: 'BAHIA' },
  { uf: 'CE', alias: 'CEARA' },
  { uf: 'DF', alias: 'DISTRITOFEDERAL' },
  { uf: 'ES', alias: 'ESPIRITOSANTO' },
  { uf: 'GO', alias: 'GOIAS' },
  { uf: 'MA', alias: 'MARANHAO' },
  { uf: 'MT', alias: 'MATOGROSSO' },
  { uf: 'MS', alias: 'MATOGROSSODOSUL' },
  { uf: 'MG', alias: 'MINASGERAIS' },
  { uf: 'MG', alias: 'MINAS' },
  { uf: 'MG', alias: 'MG' },
  { uf: 'PA', alias: 'PARA' },
  { uf: 'PB', alias: 'PARAIBA' },
  { uf: 'PR', alias: 'PARANA' },
  { uf: 'PE', alias: 'PERNAMBUCO' },
  { uf: 'PI', alias: 'PIAUI' },
  { uf: 'RJ', alias: 'RIODEJANEIRO' },
  { uf: 'RJ', alias: 'RJ' },
  { uf: 'RN', alias: 'RIOGRANDEDONORTE' },
  { uf: 'RS', alias: 'RIOGRANDEDOSUL' },
  { uf: 'RS', alias: 'RS' },
  { uf: 'RO', alias: 'RONDONIA' },
  { uf: 'RR', alias: 'RORAIMA' },
  { uf: 'SC', alias: 'SANTACATARINA' },
  { uf: 'SP', alias: 'SAOPAULO' },
  { uf: 'SP', alias: 'SP' },
  { uf: 'SE', alias: 'SERGIPE' },
  { uf: 'TO', alias: 'TOCANTINS' },
];

// Longest alias first: a state name that is itself a prefix of another
// state's name (e.g. "PARA" inside "PARANA") must only match once the
// longer, more specific alias has had first chance to claim that text.
const UF_ALIASES = [...RAW_ALIASES].sort((a, b) => b.alias.length - a.alias.length);

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/**
 * Finds every UF named in a piece of text (a post title, a PDF filename).
 * Pure. Matches longest-alias-first, masking each match out of the working
 * text before trying shorter aliases, so a longer state name is never
 * mis-split into a shorter one it happens to contain (Paraná vs. Pará) and a
 * short two-letter code never matches inside an unrelated longer name
 * (Espírito Santo vs. São Paulo's "SP").
 */
export function extractQuaestUfMentions(text: string): string[] {
  let working = normalize(text);
  const found: string[] = [];

  for (const { uf, alias } of UF_ALIASES) {
    const index = working.indexOf(alias);
    if (index === -1) continue;
    found.push(uf);
    working = working.slice(0, index) + '#'.repeat(alias.length) + working.slice(index + alias.length);
  }

  return found;
}

const UF_CODES: ReadonlyArray<string> = [...new Set(RAW_ALIASES.map((entry) => entry.uf))];

// Multi-word/full-name aliases (plus the informal "Minas" short form) work
// the same in a title as in a filename; the four 2-letter codes already in
// RAW_ALIASES are dropped here and regenerated for every UF below, since
// word-boundary matching (unlike extractQuaestUfMentions's raw substring
// search) makes it safe to recognize a bare code for any state in a title,
// not just the ones a filename was observed to abbreviate.
const TITLE_ALIASES = [...RAW_ALIASES.filter((entry) => entry.alias.length > 2), ...UF_CODES.map((uf) => ({ uf, alias: uf }))].sort(
  (a, b) => b.alias.length - a.alias.length,
);

interface TitleToken {
  raw: string;
  normalized: string;
}

function tokenize(text: string): TitleToken[] {
  const words = text.match(/\p{L}+/gu) ?? [];
  return words.map((raw) => ({ raw, normalized: normalize(raw) }));
}

/**
 * Like extractQuaestUfMentions, but for natural-language post titles rather
 * than a machine-generated filename: matches whole words or word sequences,
 * never a bare substring inside an unrelated word — "disputa" must never
 * read as "SP" (issue #7, found via real posts: a national poll wrongly
 * tagged São Paulo, a real two-state post that gained a phantom third
 * state, and an 11-protocolo national round-up wrongly treated as
 * single-state). A match only counts when its first word is capitalized in
 * the original text — a state name is always a capitalized proper noun in
 * a real title, while at least two of the two-letter codes this function
 * newly recognizes coincide with an ordinary lowercase word once accents
 * are stripped ("para"/PA, "se"/SE) — rather than special-casing just those
 * two, every match gets the same proper-noun check, since a titlecased
 * table can't guarantee it has found every such collision among 27 codes.
 * Matches longest-alias-first, marking each match's tokens as consumed
 * before trying shorter aliases, mirroring extractQuaestUfMentions's
 * masking so a longer name is never mis-split.
 */
export function extractQuaestUfMentionsInTitle(text: string): string[] {
  const tokens = tokenize(text);
  const consumed = new Array<boolean>(tokens.length).fill(false);
  const found: string[] = [];

  for (const { uf, alias } of TITLE_ALIASES) {
    for (let start = 0; start < tokens.length; start++) {
      if (consumed[start]) continue;
      if (!/^\p{Lu}/u.test((tokens[start] as TitleToken).raw)) continue;

      let combined = '';
      let end = start;
      while (end < tokens.length && !consumed[end] && combined.length < alias.length) {
        combined += (tokens[end] as TitleToken).normalized;
        end++;
      }
      if (combined !== alias) continue;

      found.push(uf);
      for (let i = start; i < end; i++) consumed[i] = true;
      break;
    }
  }

  return found;
}

/**
 * Like extractQuaestUfMentions, but only for the case where the text is
 * expected to name exactly one state (a report filename) — returns null,
 * never a guess, when zero or more than one UF is found.
 */
export function extractSingleQuaestUf(text: string): string | null {
  const ufs = extractQuaestUfMentions(text);
  return ufs.length === 1 ? (ufs[0] as string) : null;
}

/**
 * Extracts the single UF a report PDF's URL names, by filename alone (the
 * part after the last `/`) — see extractSingleQuaestUf.
 */
export function extractQuaestUfFromPdfUrl(sourceUrl: string): string | null {
  const filename = sourceUrl.split('/').pop() ?? sourceUrl;
  return extractSingleQuaestUf(filename);
}
