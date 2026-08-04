import type { Abrangencia } from '../pesquisas/pesquisa.entity';

export interface TseCatalogEntry {
  protocolo: string;
  instituto: string;
  contratante: string | null;
  pagante: string | null;
  cargo: string;
  uf: string;
  abrangencia: Abrangencia;
  dataInicioCampo: string | null;
  dataFimCampo: string | null;
  dataRegistro: string;
}
