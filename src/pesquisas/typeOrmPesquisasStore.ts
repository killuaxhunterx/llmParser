import type { DataSource } from 'typeorm';
import { IsNull } from 'typeorm';
import type { TseCatalogEntry } from '../tse/tseCatalogEntry';
import { Pesquisa, type FonteResultado } from './pesquisa.entity';
import { Quesito } from './quesito.entity';
import type { PendingPesquisa, PesquisaFilters, PesquisasStore } from './pesquisasStore';

// pesquisa.dataDivulgacao is a `date` column, persisted as a plain
// YYYY-MM-DD string (see dataInicioCampo/dataRegistro) — Date objects arrive
// here from ResultCandidate.publishedAt and get truncated to their UTC
// calendar date before being written.
function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Each Pesquisa row binds ~13 columns; Postgres's wire protocol caps a single
// statement at 65535 bound parameters, and large-batch upserts (e.g.
// backfill registering years of TSE history in one run) blow well past that
// long before actually reaching it — see the parent PRD's historical
// backfill work. Chunking keeps every upsert comfortably inside the limit.
const UPSERT_CHUNK_SIZE = 500;

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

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
    for (const batch of chunk(rows, UPSERT_CHUNK_SIZE)) {
      await this.repo.upsert(batch, ['protocolo']);
    }
  }

  async findPendingResult(): Promise<PendingPesquisa[]> {
    return this.repo.find({
      where: { status: 'pending_result' },
      select: { id: true, protocolo: true },
    });
  }

  async markMatched(protocolo: string, fonteResultado: FonteResultado, pdfUrl: string, dataDivulgacao?: Date): Promise<void> {
    await this.repo.update(
      { protocolo },
      {
        status: 'pending_extraction',
        fonteResultado,
        resultPdfUrl: pdfUrl,
        ...(dataDivulgacao ? { dataDivulgacao: toDateOnly(dataDivulgacao) } : {}),
      },
    );
  }

  async findByProtocolo(protocolo: string): Promise<Pesquisa | null> {
    return this.repo.findOne({ where: { protocolo } });
  }

  async findMissingDataDivulgacao(fonteResultado: FonteResultado): Promise<PendingPesquisa[]> {
    return this.repo.find({
      where: { fonteResultado, dataDivulgacao: IsNull() },
      select: { id: true, protocolo: true },
    });
  }

  async setDataDivulgacao(protocolo: string, dataDivulgacao: Date): Promise<void> {
    await this.repo.update({ protocolo }, { dataDivulgacao: toDateOnly(dataDivulgacao) });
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
      // pesquisa.cargo can hold multiple comma-joined cargos for a joint
      // race (e.g. "Governador, Senador") — see ADR-0001. Match membership
      // in that list, not string equality, so ?cargo=Senador finds it too.
      qb.andWhere(
        `:cargo = ANY (SELECT trim(c) FROM unnest(string_to_array(pesquisa.cargo, ',')) AS c)`,
        { cargo: filters.cargo },
      );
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
