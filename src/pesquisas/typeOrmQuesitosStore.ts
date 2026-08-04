import type { DataSource } from 'typeorm';
import { IsNull } from 'typeorm';
import { Quesito } from './quesito.entity';
import type { QuesitosStore, QuesitoToInsert } from './quesitosStore';

export class TypeOrmQuesitosStore implements QuesitosStore {
  constructor(private readonly dataSource: DataSource) {}

  private get repo() {
    return this.dataSource.getRepository(Quesito);
  }

  async insertMany(pesquisaId: number, quesitos: readonly QuesitoToInsert[]): Promise<void> {
    if (quesitos.length === 0) return;
    const rows = quesitos.map((quesito) => this.repo.create({ ...quesito, pesquisaId }));
    await this.repo.insert(rows);
  }

  async findByPesquisaId(pesquisaId: number): Promise<Quesito[]> {
    return this.repo.find({ where: { pesquisaId } });
  }

  async findUnresolvedCandidato(): Promise<Quesito[]> {
    return this.repo.find({ where: { candidatoId: IsNull() } });
  }

  async setCandidatoId(quesitoId: number, candidatoId: number): Promise<boolean> {
    const result = await this.repo.update({ id: quesitoId }, { candidatoId });
    return (result.affected ?? 0) > 0;
  }
}
