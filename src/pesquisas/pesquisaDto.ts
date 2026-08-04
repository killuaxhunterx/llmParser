import type { Pesquisa } from './pesquisa.entity';
import type { Quesito } from './quesito.entity';
import { toQuesitoDto } from './quesitoDto';
import type { QuesitosStore } from './quesitosStore';

export function toPesquisaDto(pesquisa: Pesquisa, quesitos: readonly Quesito[]) {
  return {
    protocolo: pesquisa.protocolo,
    instituto: pesquisa.instituto,
    contratante: pesquisa.contratante,
    pagante: pesquisa.pagante,
    cargo: pesquisa.cargo,
    uf: pesquisa.uf,
    abrangencia: pesquisa.abrangencia,
    dataInicioCampo: pesquisa.dataInicioCampo,
    dataFimCampo: pesquisa.dataFimCampo,
    dataRegistro: pesquisa.dataRegistro,
    status: pesquisa.status,
    fonteResultado: pesquisa.fonteResultado,
    failureReason: pesquisa.failureReason,
    quesitos: quesitos.map(toQuesitoDto),
  };
}

// Loads and attaches each pesquisa's full quesitos list before serializing —
// used by list endpoints that return every candidato's numbers per pesquisa
// (GET /pesquisas). GET /candidatos/:id/pesquisas instead filters quesitos
// down to just that candidato before calling toPesquisaDto directly, since
// it's about that candidato's own trajectory, not the whole pesquisa.
export async function toPesquisaDtos(pesquisas: readonly Pesquisa[], quesitosStore: QuesitosStore) {
  return Promise.all(
    pesquisas.map(async (pesquisa) => toPesquisaDto(pesquisa, await quesitosStore.findByPesquisaId(pesquisa.id))),
  );
}
