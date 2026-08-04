import type { FonteResultado } from '../pesquisas/pesquisa.entity';

export interface ResultCandidate {
  protocolo: string;
  pdfUrl: string;
  sourceName: FonteResultado;
  publishedAt: Date;
}

export interface ResultSourceAdapter {
  sourceName: FonteResultado;
  discoverCandidates(after: Date): Promise<ResultCandidate[]>;
}
