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
