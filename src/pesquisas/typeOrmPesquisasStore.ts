import type { DataSource } from 'typeorm';
import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import { Pesquisa, type FonteResultado } from './pesquisa.entity';
import type { PendingPesquisa, PesquisasStore } from './pesquisasStore';

export class TypeOrmPesquisasStore implements PesquisasStore {
  constructor(private readonly dataSource: DataSource) {}

  private get repo() {
    return this.dataSource.getRepository(Pesquisa);
  }

  async knownProtocolos(): Promise<Set<string>> {
    const rows = await this.repo.find({ select: { protocolo: true } });
    return new Set(rows.map((row) => row.protocolo));
  }

  async upsertRegistrations(entries: readonly TseCatalogEntry[]): Promise<void> {
    if (entries.length === 0) return;
    const rows = entries.map((entry) =>
      this.repo.create({
        ...entry,
        status: 'pending_result',
        fonteResultado: null,
        resultPdfUrl: null,
      }),
    );
    await this.repo.upsert(rows, ['protocolo']);
  }

  async findPendingResult(): Promise<PendingPesquisa[]> {
    return this.repo.find({
      where: { status: 'pending_result' },
      select: { id: true, protocolo: true },
    });
  }

  async markMatched(protocolo: string, fonteResultado: FonteResultado, pdfUrl: string): Promise<void> {
    await this.repo.update({ protocolo }, { status: 'pending_extraction', fonteResultado, resultPdfUrl: pdfUrl });
  }

  async findByProtocolo(protocolo: string): Promise<Pesquisa | null> {
    return this.repo.findOne({ where: { protocolo } });
  }

  async markExtracted(protocolo: string): Promise<void> {
    await this.repo.update({ protocolo }, { status: 'extracted' });
  }
}
