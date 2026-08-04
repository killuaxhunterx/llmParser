import { parseIpsosIpecArticle } from '../../../src/resultSources/ipsosIpec/parseIpsosIpecArticle';

describe('parseIpsosIpecArticle', () => {
  it('extracts the PDF link and both a regional and national registro', () => {
    // Modeled on the real Ceará governador article, docs/research/ipec-distribution.md §4.
    const html =
      '<p>Registrada no Tribunal Regional Eleitoral sob o protocolo Nº CE-05739/2026 e no ' +
      'Tribunal Superior Eleitoral sob o protocolo Nº BR-07235/2026.</p>' +
      '<a href="https://www.ipsos.com/sites/default/files/ct/publication/documents/2026-07/26-059792%20Elei%C3%A7%C3%B5es%202026%20CE%20QT%20-%20Pesquisa%20Ipsos-Ipec_release.pdf">baixar</a>';

    expect(parseIpsosIpecArticle(html)).toEqual({
      pdfUrl:
        'https://www.ipsos.com/sites/default/files/ct/publication/documents/2026-07/26-059792%20Elei%C3%A7%C3%B5es%202026%20CE%20QT%20-%20Pesquisa%20Ipsos-Ipec_release.pdf',
      protocolos: ['CE-05739/2026', 'BR-07235/2026'],
    });
  });

  it('returns an empty protocolos array for a poll with a PDF but no registro (pre-registration attitudinal poll)', () => {
    const html =
      '<p>Estudo de aprovação sem registro TSE, fielded antes de janeiro de 2026.</p>' +
      '<a href="https://www.ipsos.com/sites/default/files/ct/publication/documents/2025-12/aprovacao.pdf">baixar</a>';

    expect(parseIpsosIpecArticle(html)).toEqual({
      pdfUrl: 'https://www.ipsos.com/sites/default/files/ct/publication/documents/2025-12/aprovacao.pdf',
      protocolos: [],
    });
  });

  it('returns null when no PDF link is present', () => {
    expect(parseIpsosIpecArticle('<p>Registrada sob o protocolo Nº BR-07235/2026.</p>')).toBeNull();
  });
});
