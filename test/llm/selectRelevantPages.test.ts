import { selectRelevantPages } from '../../src/llm/selectRelevantPages';

describe('selectRelevantPages', () => {
  it('keeps pages whose text mentions a quesito type', () => {
    const pages = [
      'PESQUISA MEIO / IDEIA — capa',
      'INTENÇÃO DE VOTO 1° TURNO ESTIMULADA com Fulano',
      'ESPONTÂNEA — em quem você votaria',
      'metodologia e ficha técnica',
      'REJEIÇÃO — quem você não votaria de jeito nenhum',
      'SEGUNDO TURNO: Fulano x Ciclano',
    ];

    expect(selectRelevantPages(pages)).toEqual([1, 2, 4, 5]);
  });

  it('matches regardless of accents or case', () => {
    const pages = ['espontanea sem acento', 'ROLE ROLE ROLE', 'Rejeição Com Acento'];

    expect(selectRelevantPages(pages)).toEqual([0, 2]);
  });

  it('falls back to every page when nothing matches, so filtering never drops an entire PDF', () => {
    const pages = ['capa', 'metodologia', 'ficha técnica'];

    expect(selectRelevantPages(pages)).toEqual([0, 1, 2]);
  });

  it('returns an empty array for an empty PDF', () => {
    expect(selectRelevantPages([])).toEqual([]);
  });
});
