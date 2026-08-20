import {
  extractQuaestUfFromPdfUrl,
  extractQuaestUfMentions,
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
