import type { DataSource } from 'typeorm';
import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import { Pesquisa, type FonteResultado } from './pesquisa.entity';
import { Quesito } from './quesito.entity';
import type { PendingPesquisa, PesquisaFilters, PesquisasStore } from './pesquisasStore';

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

  async findRetryable(): Promise<PendingPesquisa[]> {
    return this.repo.find({
      where: [{ status: 'pending_extraction' }, { status: 'failed' }],
      select: { id: true, protocolo: true },
    });
  }

  async markFailed(protocolo: string, reason: string): Promise<void> {
    await this.repo.update({ protocolo }, { status: 'failed', failureReason: reason });
  }

  async findFailed(): Promise<Pesquisa[]> {
    return this.repo.find({ where: { status: 'failed' } });
  }

  async retryFailed(protocolo: string): Promise<boolean> {
    const result = await this.repo.update({ protocolo, status: 'failed' }, { status: 'pending_extraction', failureReason: null });
    return (result.affected ?? 0) > 0;
  }

  async findMany(filters: PesquisaFilters): Promise<Pesquisa[]> {
    const qb = this.repo.createQueryBuilder('pesquisa');

    if (filters.candidatoId !== undefined) {
      qb.innerJoin(
        Quesito,
        'quesito',
        'quesito.pesquisaId = pesquisa.id AND quesito.candidatoId = :candidatoId',
        { candidatoId: filters.candidatoId },
      );
    }
    if (filters.cargo !== undefined) {
      qb.andWhere('pesquisa.cargo = :cargo', { cargo: filters.cargo });
    }
    if (filters.uf !== undefined) {
      qb.andWhere('pesquisa.uf = :uf', { uf: filters.uf });
    }
    if (filters.from !== undefined) {
      qb.andWhere('pesquisa.dataInicioCampo >= :from', { from: filters.from });
    }
    if (filters.to !== undefined) {
      qb.andWhere('pesquisa.dataInicioCampo <= :to', { to: filters.to });
    }

    return qb.distinct(true).getMany();
  }
}
