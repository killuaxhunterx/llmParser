import type { DataSource } from 'typeorm';
import { IsNull } from 'typeorm';
import { Quesito } from './quesito.entity';
import type { QuesitosStore, QuesitoCorrection } from './quesitosStore';

export class TypeOrmQuesitosStore implements QuesitosStore {
  constructor(private readonly dataSource: DataSource) {}

  private get repo() {
    return this.dataSource.getRepository(Quesito);
  }

  async findByPesquisaId(pesquisaId: number): Promise<Quesito[]> {
    return this.repo.find({ where: { pesquisaId } });
  }

  async findUnresolvedCandidato(): Promise<Quesito[]> {
    return this.repo.find({ where: { candidatoId: IsNull() } });
  }

  // Serves the unresolved-candidato queue specifically — leaves reviewStatus
  // untouched since candidato resolution and confidence-based review are
  // separate review queues. See applyCorrection for the confidence queue's
  // equivalent, which does mark reviewStatus.
  async setCandidatoId(quesitoId: number, candidatoId: number): Promise<boolean> {
    const result = await this.repo.update({ id: quesitoId }, { candidatoId });
    return (result.affected ?? 0) > 0;
  }

  async findNeedsReview(): Promise<Quesito[]> {
    return this.repo.find({ where: { reviewStatus: 'needs_review' } });
  }

  // Serves the needs_review confidence queue — unlike setCandidatoId, always
  // marks the quesito reviewed since a correction here resolves the reason
  // it needed review in the first place.
  async applyCorrection(quesitoId: number, correction: QuesitoCorrection): Promise<boolean> {
    const result = await this.repo.update({ id: quesitoId }, { ...correction, reviewStatus: 'reviewed' });
    return (result.affected ?? 0) > 0;
  }
}
