import { Column, Entity, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export type Abrangencia = 'nacional' | 'estadual' | 'municipal';

export type PesquisaStatus = 'pending_result' | 'pending_extraction' | 'extracted' | 'failed';

export type FonteResultado = 'poder360' | 'atlasintel' | 'parana_pesquisas' | 'ipsos_ipec' | 'quaest';

@Entity({ name: 'pesquisas' })
export class Pesquisa {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  protocolo!: string;

  @Column()
  instituto!: string;

  @Column({ type: 'text', nullable: true })
  contratante!: string | null;

  @Column({ type: 'text', nullable: true })
  pagante!: string | null;

  @Column()
  cargo!: string;

  @Column({ length: 2 })
  uf!: string;

  @Column({ type: 'varchar' })
  abrangencia!: Abrangencia;

  @Column({ name: 'data_inicio_campo', type: 'date', nullable: true })
  dataInicioCampo!: string | null;

  @Column({ name: 'data_fim_campo', type: 'date', nullable: true })
  dataFimCampo!: string | null;

  @Column({ name: 'data_registro', type: 'date' })
  dataRegistro!: string;

  // When the poll's results actually became public, as reported by the
  // result source (poder360/atlasintel/parana_pesquisas/ipsos_ipec/quaest) —
  // distinct from dataRegistro (TSE filing, legally up to 5 days *earlier*,
  // Lei 9.504/97 art. 33), the fieldwork window, and createdAt (ingestion).
  // Null until a result is matched; may stay null forever for a pesquisa
  // whose source backfill couldn't recover it.
  @Column({ name: 'data_divulgacao', type: 'date', nullable: true })
  dataDivulgacao!: string | null;

  @Column({ type: 'varchar', default: 'pending_result' })
  status!: PesquisaStatus;

  @Column({ name: 'fonte_resultado', type: 'varchar', nullable: true })
  fonteResultado!: FonteResultado | null;

  @Column({ name: 'result_pdf_url', type: 'text', nullable: true })
  resultPdfUrl!: string | null;

  // Set when status is 'failed' — why the last extraction attempt failed
  // (download error, LLM error). Cleared back to null on retry.
  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
