import type { DataSource } from 'typeorm';
import { Pesquisa } from './pesquisa.entity';
import { Quesito } from './quesito.entity';
import type { ExtractionWriter } from './extractionWriter';
import type { PendingPesquisa } from './pesquisasStore';
import type { QuesitoToInsert } from './quesitosStore';

export class TypeOrmExtractionWriter implements ExtractionWriter {
  constructor(private readonly dataSource: DataSource) {}

  async saveExtraction(pesquisa: PendingPesquisa, quesitos: readonly QuesitoToInsert[]): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      if (quesitos.length > 0) {
        const quesitoRepo = manager.getRepository(Quesito);
        const rows = quesitos.map((quesito) => quesitoRepo.create({ ...quesito, pesquisaId: pesquisa.id }));
        await quesitoRepo.insert(rows);
      }
      await manager.getRepository(Pesquisa).update({ protocolo: pesquisa.protocolo }, { status: 'extracted' });
    });
  }
}
