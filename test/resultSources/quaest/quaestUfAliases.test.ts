import {
  extractQuaestUfFromPdfUrl,
  extractQuaestUfMentions,
  extractQuaestUfMentionsInTitle,
  extractSingleQuaestUf,
} from '../../../src/resultSources/quaest/quaestUfAliases';

describe('extractQuaestUfMentions', () => {
  it('finds every state named in a multi-state post title', () => {
    // Real title, docs/research/quaest-distribution.md §4.
    expect(extractQuaestUfMentions('Pesquisa Genial/Quaest: eleições no Rio Grande do Sul, Goiás e Ceará')).toEqual(
      expect.arrayContaining(['RS', 'GO', 'CE']),
    );
  });

  it('recognizes the informal short form "Minas" for Minas Gerais', () => {
    expect(extractQuaestUfMentions('Pesquisa Genial/Quaest: eleições em Minas e Pernambuco')).toEqual(
      expect.arrayContaining(['MG', 'PE']),
    );
  });

  it('does not let a shorter state name falsely match inside a longer one (Pará vs Paraná)', () => {
    expect(extractQuaestUfMentions('GENIALQUAESTPARANAJUL26.pdf')).toEqual(['PR']);
    expect(extractQuaestUfMentions('GENIALQUAESTPARAJUL26.pdf')).toEqual(['PA']);
  });

  it('does not let a short two-letter alias falsely match inside an unrelated longer state name', () => {
    // "ESPIRITOSANTO" contains the letters "SP" — must not be read as São Paulo.
    expect(extractQuaestUfMentions('GENIALQUAESTESPIRITOSANTOJUL26.pdf')).toEqual(['ES']);
  });

  it('returns an empty array when no state is mentioned', () => {
    expect(extractQuaestUfMentions('Pesquisa Genial/Quaest: cenário nacional')).toEqual([]);
  });
});

describe('extractQuaestUfMentionsInTitle', () => {
  it('does not let a two-letter code falsely match inside an unrelated word (issue #7 — "disputa" contains "sp")', () => {
    // Real title, post 4709 — a national poll, no state should be found.
    expect(
      extractQuaestUfMentionsInTitle('Genial/Quaest: a recuperação de Flávio Bolsonaro e o novo ritmo da disputa presidencial'),
    ).toEqual([]);
    // Real title, post 3813 — same bug, another national poll.
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: Lula lidera, mas não empolga: os sinais da disputa presidencial')).toEqual([]);
    // "respeito" contains "sp" too, same failure mode as "disputa".
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: o respeito dos eleitores pela apuração')).toEqual([]);
  });

  it('requires every match to be capitalized, not just the two originally-flagged homographs (issue #7 review) — "má"/MA (Maranhão)', () => {
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: a avaliação do governo é boa ou má para os eleitores')).toEqual([]);
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: eleições no Maranhão')).toEqual(['MA']);
  });

  it('does not add a phantom extra state to a real multi-state title (issue #7 — post 4186)', () => {
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest em Minas e Pernambuco: os novos cenários da disputa eleitoral')).toEqual([
      'PE',
      'MG',
    ]);
  });

  it('does not treat a national round-up post as single-state (issue #7 — post 4314, 11 protocolos)', () => {
    expect(
      extractQuaestUfMentionsInTitle('Pesquisa Genial/Quaest: o mapa das eleições de 2026 nos principais estados do Brasil'),
    ).toEqual([]);
  });

  it('does not read the lowercase preposition "para" as the state Pará, but does read a capitalized "Pará" (issue #7 — post 4346)', () => {
    expect(
      extractQuaestUfMentionsInTitle('Genial/Quaest: a movimentação na avaliação do governo Lula e o cenário eleitoral para 2026'),
    ).toEqual([]);
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: os cenários eleitorais no Rio de Janeiro, Paraná e Pará')).toEqual([
      'RJ',
      'PR',
      'PA',
    ]);
  });

  it('does not read the lowercase conjunction "se" as the state Sergipe, but does read a capitalized "Sergipe"', () => {
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: o que muda se Lula perder no 2º turno')).toEqual([]);
    expect(extractQuaestUfMentionsInTitle('Genial/Quaest: eleições em Sergipe')).toEqual(['SE']);
  });

  it('recognizes a bare two-letter code for any state in a title, not just the handful safe under substring matching (issue #7 — post 4570)', () => {
    // Order isn't a contract — like extractQuaestUfMentions, it reflects
    // alias-table order, not the state's position in the text.
    const result = extractQuaestUfMentionsInTitle('Pesquisa Genial/Quaest: confira os cenários eleitorais no RJ, PR e PA');
    expect(result).toHaveLength(3);
    expect(result).toEqual(expect.arrayContaining(['RJ', 'PR', 'PA']));
  });

  it('still finds every state in a real multi-state title (regression)', () => {
    const result = extractQuaestUfMentionsInTitle('Pesquisa Genial/Quaest: eleições no Rio Grande do Sul, Goiás e Ceará');
    expect(result).toHaveLength(3);
    expect(result).toEqual(expect.arrayContaining(['RS', 'GO', 'CE']));
  });

  it('still recognizes the informal short form "Minas" for Minas Gerais (regression)', () => {
    expect(extractQuaestUfMentionsInTitle('Pesquisa Genial/Quaest: eleições em Minas e Pernambuco')).toEqual(['PE', 'MG']);
  });

  it('returns an empty array when no state is mentioned', () => {
    expect(extractQuaestUfMentionsInTitle('Pesquisa Genial/Quaest: cenário nacional')).toEqual([]);
  });
});

describe('extractSingleQuaestUf', () => {
  it('returns the UF for an unambiguous filename', () => {
    expect(extractSingleQuaestUf('GENIALQUAESTCEARAJUL26.pdf')).toBe('CE');
    expect(extractSingleQuaestUf('GENIALQUAESTRSJUL26.pdf')).toBe('RS');
  });

  it('returns null when no state is found', () => {
    expect(extractSingleQuaestUf('GENIALQUAESTNACIONALJUL26.pdf')).toBeNull();
  });
});

describe('extractQuaestUfFromPdfUrl', () => {
  it('extracts the UF from the filename portion of a full PDF URL', () => {
    expect(extractQuaestUfFromPdfUrl('https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTCEARAJUL26.pdf')).toBe('CE');
  });

  it('returns null when the URL names no state', () => {
    expect(extractQuaestUfFromPdfUrl('https://quaest.com.br/wp-content/uploads/2026/07/GENIALQUAESTNACIONALJUL26.pdf')).toBeNull();
  });
});
