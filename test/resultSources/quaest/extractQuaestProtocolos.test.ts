import { extractQuaestProtocolos } from '../../../src/resultSources/quaest/extractQuaestProtocolos';
import quaestPostFixture from '../../fixtures/quaest-post.json';

describe('extractQuaestProtocolos', () => {
  it('extracts every protocolo from a saved real Quaest WP-JSON post payload', () => {
    // Fixture modeled on post id 4692, docs/research/quaest-distribution.md §4.
    const protocolos = extractQuaestProtocolos(quaestPostFixture.content.rendered);

    expect(protocolos.sort()).toEqual(
      ['GO-01701/2026', 'BR-08063/2026', 'CE-09277/2026', 'BR-03238/2026', 'RS-04790/2026', 'BR-01871/2026'].sort(),
    );
  });

  it('deduplicates a protocolo repeated in the same post', () => {
    const html = '<p>registrado sob o número RJ-02770/2026.</p><p>Reforçamos: RJ-02770/2026.</p>';

    expect(extractQuaestProtocolos(html)).toEqual(['RJ-02770/2026']);
  });

  it('returns an empty array when the post has no protocolo', () => {
    expect(extractQuaestProtocolos('<p>Sem menção a registro nesta postagem.</p>')).toEqual([]);
  });
});
