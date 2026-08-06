import AdmZip from 'adm-zip';
import { fetchTseCatalog } from '../../src/tse/fetchTseCatalog';

const MAIN_HEADER =
  'NR_PROTOCOLO_REGISTRO;SG_UF;SG_UE;DS_CARGO;NM_EMPRESA;NM_EMPRESA_FANTASIA;DT_INICIO_PESQUISA;DT_FIM_PESQUISA;DT_REGISTRO';
const CONTRATANTE_HEADER = 'NR_PROTOCOLO_REGISTRO;NM_CONTRATANTE';
const PAGANTE_HEADER = 'NR_PROTOCOLO_REGISTRO;NM_PAGANTE';

function mainRow(protocolo: string, uf: string): string {
  return [protocolo, uf, uf, '"Presidente"', '"Instituto"', '""', '2026-03-28 00:00:00', '2026-04-01 00:00:00', '2026-04-08 22:21:17'].join(
    ';',
  );
}

function zipWithEntries(entries: Record<string, string>): Buffer {
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(entries)) {
    zip.addFile(name, Buffer.from(content, 'latin1'));
  }
  return zip.toBuffer();
}

function mockFetchSequence(zips: Record<string, Buffer>): void {
  global.fetch = jest.fn(async (url: string | URL | Request) => {
    const key = Object.keys(zips).find((k) => String(url).includes(k));
    if (!key) throw new Error(`Unexpected fetch: ${String(url)}`);
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => zips[key]!.buffer.slice(zips[key]!.byteOffset, zips[key]!.byteOffset + zips[key]!.byteLength),
    } as unknown as Response;
  }) as unknown as typeof fetch;
}

describe('fetchTseCatalog', () => {
  const emptyContratante = zipWithEntries({ 'pesquisa_contratante_2016_BRASIL.csv': `${CONTRATANTE_HEADER}\n` });
  const emptyPagante = zipWithEntries({ 'pesquisa_pagante_2016_BRASIL.csv': `${PAGANTE_HEADER}\n` });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads the national entry when named _BRASIL.csv', async () => {
    const main = zipWithEntries({
      'pesquisa_eleitoral_2026_BRASIL.csv': [MAIN_HEADER, mainRow('BR001', 'BR')].join('\n'),
    });
    mockFetchSequence({
      pesquisa_eleitoral_2026: main,
      pesquisa_contratante_2026: zipWithEntries({ 'pesquisa_contratante_2026_BRASIL.csv': `${CONTRATANTE_HEADER}\n` }),
      pesquisa_pagante_2026: zipWithEntries({ 'pesquisa_pagante_2026_BRASIL.csv': `${PAGANTE_HEADER}\n` }),
    });

    const catalog = await fetchTseCatalog(2026);

    expect(catalog.map((e) => e.protocolo)).toEqual(['BR001']);
  });

  it('falls back to _BR.csv when no _BRASIL.csv entry exists (matches 2018)', async () => {
    const main = zipWithEntries({
      'pesquisa_eleitoral_2018_BR.csv': [MAIN_HEADER, mainRow('BR002', 'BR')].join('\n'),
    });
    mockFetchSequence({
      pesquisa_eleitoral_2018: main,
      pesquisa_contratante_2018: zipWithEntries({ 'pesquisa_contratante_2018_BR.csv': `${CONTRATANTE_HEADER}\n` }),
      pesquisa_pagante_2018: zipWithEntries({ 'pesquisa_pagante_2018_BR.csv': `${PAGANTE_HEADER}\n` }),
    });

    const catalog = await fetchTseCatalog(2018);

    expect(catalog.map((e) => e.protocolo)).toEqual(['BR002']);
  });

  it('synthesizes a national CSV from per-UF entries when neither _BRASIL.csv nor _BR.csv exists (matches 2016)', async () => {
    const main = zipWithEntries({
      'pesquisa_eleitoral_2016_AC.csv': [MAIN_HEADER, mainRow('AC001', 'AC')].join('\n'),
      'pesquisa_eleitoral_2016_SP.csv': [MAIN_HEADER, mainRow('SP001', 'SP')].join('\n'),
      'LEIAME.pdf': 'not a csv',
    });
    mockFetchSequence({
      pesquisa_eleitoral_2016: main,
      pesquisa_contratante_2016: emptyContratante,
      pesquisa_pagante_2016: emptyPagante,
    });

    const catalog = await fetchTseCatalog(2016);

    expect(catalog.map((e) => e.protocolo).sort()).toEqual(['AC001', 'SP001']);
  });

  it('throws when the download itself fails', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 404 }) as unknown as Response) as unknown as typeof fetch;

    await expect(fetchTseCatalog(2013)).rejects.toThrow('HTTP 404');
  });
});
