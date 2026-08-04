import { Column, Entity, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export type Abrangencia = 'nacional' | 'estadual' | 'municipal';

export type PesquisaStatus = 'pending_result' | 'pending_extraction' | 'extracted' | 'failed';

export type FonteResultado = 'poder360' | 'atlasintel' | 'parana_pesquisas' | 'ipsos_ipec';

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

  @Column({ type: 'date', nullable: true })
  dataInicioCampo!: string | null;

  @Column({ type: 'date', nullable: true })
  dataFimCampo!: string | null;

  @Column({ type: 'date' })
  dataRegistro!: string;

  @Column({ type: 'varchar', default: 'pending_result' })
  status!: PesquisaStatus;

  @Column({ type: 'varchar', nullable: true })
  fonteResultado!: FonteResultado | null;

  @Column({ type: 'text', nullable: true })
  resultPdfUrl!: string | null;

  // Set when status is 'failed' — why the last extraction attempt failed
  // (download error, LLM error). Cleared back to null on retry.
  @Column({ type: 'text', nullable: true })
  failureReason!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
