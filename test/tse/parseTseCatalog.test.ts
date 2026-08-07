import { parseTseCatalog } from '../../src/tse/parseTseCatalog';

const MAIN_HEADER =
  'NR_PROTOCOLO_REGISTRO;SG_UF;SG_UE;DS_CARGO;NM_EMPRESA;NM_EMPRESA_FANTASIA;DT_INICIO_PESQUISA;DT_FIM_PESQUISA;DT_REGISTRO';
const CONTRATANTE_HEADER = 'NR_PROTOCOLO_REGISTRO;NM_CONTRATANTE';
const PAGANTE_HEADER = 'NR_PROTOCOLO_REGISTRO;NM_PAGANTE';

function mainRow(fields: {
  protocolo: string;
  uf: string;
  ue: string;
  cargo: string;
  empresa?: string;
  fantasia?: string;
  inicio?: string;
  fim?: string;
  registro: string;
}): string {
  return [
    fields.protocolo,
    fields.uf,
    fields.ue,
    `"${fields.cargo}"`,
    `"${fields.empresa ?? ''}"`,
    `"${fields.fantasia ?? ''}"`,
    fields.inicio ?? '',
    fields.fim ?? '',
    fields.registro,
  ].join(';');
}

describe('parseTseCatalog', () => {
  it('derives abrangencia nacional when SG_UE is BR', () => {
    const main = [
      MAIN_HEADER,
      mainRow({
        protocolo: 'BR071202026',
        uf: 'BR',
        ue: 'BR',
        cargo: 'Presidente',
        empresa: 'VETOR TECNOLOGIA',
        inicio: '2026-03-28 00:00:00',
        fim: '2026-04-01 00:00:00',
        registro: '2026-04-08 22:21:17',
      }),
    ].join('\n');

    const [entry] = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entry).toMatchObject({
      protocolo: 'BR071202026',
      abrangencia: 'nacional',
      cargo: 'Presidente',
      instituto: 'VETOR TECNOLOGIA',
      dataInicioCampo: '2026-03-28',
      dataFimCampo: '2026-04-01',
      dataRegistro: '2026-04-08',
    });
  });

  it('derives abrangencia estadual when SG_UE equals SG_UF', () => {
    const main = [
      MAIN_HEADER,
      mainRow({
        protocolo: 'AC007182026',
        uf: 'AC',
        ue: 'AC',
        cargo: 'Governador, Senador',
        empresa: 'F. FACANHA DE ALMEIDA',
        registro: '2026-06-26 09:45:36',
      }),
    ].join('\n');

    const [entry] = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entry?.abrangencia).toBe('estadual');
    expect(entry?.uf).toBe('AC');
  });

  it('derives abrangencia municipal when SG_UE differs from both SG_UF and BR', () => {
    const main = [
      MAIN_HEADER,
      mainRow({
        protocolo: 'SP012342026',
        uf: 'SP',
        ue: '71072',
        cargo: 'Prefeito',
        empresa: 'INSTITUTO X',
        registro: '2026-01-10 10:00:00',
      }),
    ].join('\n');

    const [entry] = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entry?.abrangencia).toBe('municipal');
  });

  it('joins multiple contratantes for the same protocolo, deduplicated', () => {
    const main = [
      MAIN_HEADER,
      mainRow({ protocolo: 'AC029782026', uf: 'AC', ue: 'AC', cargo: 'Governador', empresa: 'X', registro: '2026-01-01 00:00:00' }),
    ].join('\n');
    const contratante = [
      CONTRATANTE_HEADER,
      'AC029782026;"RAIMUNDO ADEMIR"',
      'AC029782026;"GLOBAL PRESS LATINA"',
      'AC029782026;"RAIMUNDO ADEMIR"',
    ].join('\n');

    const [entry] = parseTseCatalog(main, contratante, `${PAGANTE_HEADER}\n`);

    expect(entry?.contratante).toBe('RAIMUNDO ADEMIR; GLOBAL PRESS LATINA');
  });

  it('leaves contratante and pagante null when no matching rows exist', () => {
    const main = [
      MAIN_HEADER,
      mainRow({ protocolo: 'AC099672026', uf: 'AC', ue: 'AC', cargo: 'Senador', empresa: 'Y', registro: '2026-01-01 00:00:00' }),
    ].join('\n');

    const [entry] = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entry?.contratante).toBeNull();
    expect(entry?.pagante).toBeNull();
  });

  it('treats the #NULO# sentinel and empty dates as null', () => {
    const main = [
      MAIN_HEADER,
      mainRow({
        protocolo: 'AC080982026',
        uf: 'AC',
        ue: 'AC',
        cargo: 'Governador',
        empresa: '#NULO#',
        fantasia: 'AMBIENTA',
        inicio: '',
        fim: '',
        registro: '2026-01-01 00:00:00',
      }),
    ].join('\n');

    const [entry] = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entry?.instituto).toBe('AMBIENTA');
    expect(entry?.dataInicioCampo).toBeNull();
    expect(entry?.dataFimCampo).toBeNull();
  });

  it('parses DD/MM/YYYY dates and a DS_CARGOS (plural) column, matching the 2016/2018 TSE format', () => {
    const legacyHeader =
      'NR_PROTOCOLO_REGISTRO;SG_UF;SG_UE;DS_CARGOS;NM_EMPRESA;NM_EMPRESA_FANTASIA;DT_INICIO_PESQUISA;DT_FIM_PESQUISA;DT_REGISTRO';
    const main = [
      legacyHeader,
      'AC019432016;AC;AC;"Prefeito";"DATA CONTROL INSTITUTO DE PESQUISA";"";28/09/2016;28/09/2016;24/09/2016',
    ].join('\n');

    const [entry] = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entry).toMatchObject({
      protocolo: 'AC019432016',
      cargo: 'Prefeito',
      dataInicioCampo: '2016-09-28',
      dataFimCampo: '2016-09-28',
      dataRegistro: '2016-09-24',
    });
  });

  it('collapses duplicate protocolo rows in the main CSV to a single entry', () => {
    const main = [
      MAIN_HEADER,
      mainRow({ protocolo: 'AC007182026', uf: 'AC', ue: 'AC', cargo: 'Governador', empresa: 'FIRST', registro: '2026-01-01 00:00:00' }),
      mainRow({ protocolo: 'AC007182026', uf: 'AC', ue: 'AC', cargo: 'Governador', empresa: 'LATEST', registro: '2026-01-02 00:00:00' }),
    ].join('\n');

    const entries = parseTseCatalog(main, `${CONTRATANTE_HEADER}\n`, `${PAGANTE_HEADER}\n`);

    expect(entries).toHaveLength(1);
    expect(entries[0]?.instituto).toBe('LATEST');
  });
});
