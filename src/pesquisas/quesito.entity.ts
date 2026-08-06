import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type QuesitoTipo = 'estimulada' | 'espontanea' | 'rejeicao' | 'segundo_turno_cenario';

export type ReviewStatus = 'auto_published' | 'needs_review' | 'reviewed';

@Entity({ name: 'quesitos' })
export class Quesito {
  @PrimaryGeneratedColumn()
  id!: number;

  // Plain FK column, not a TypeORM relation — the DB-level foreign key
  // constraint (see the migration) is enough for this ticket's needs, and
  // avoids double-mapping the same column via both a relation and a column.
  @Column({ name: 'pesquisa_id' })
  pesquisaId!: number;

  @Column({ type: 'varchar' })
  tipo!: QuesitoTipo;

  @Column({ name: 'candidato_nome_extraido' })
  candidatoNomeExtraido!: string;

  @Column({ type: 'text', nullable: true })
  partido!: string | null;

  @Column({ type: 'numeric', precision: 5, scale: 2 })
  percentual!: number;

  // bigint, not int: real candidato_id values (know-hyper-cube's
  // sq_candidato) run up to 12 digits, well past int4's ~2.1 billion ceiling.
  // pg/TypeORM return bigint columns as strings by default to avoid silent
  // precision loss, so a transformer restores the number contract on read —
  // safe here since these values stay well under Number.MAX_SAFE_INTEGER.
  @Column({
    name: 'candidato_id',
    type: 'bigint',
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  candidatoId!: number | null;

  @Column({ name: 'confidence_score', type: 'numeric', precision: 4, scale: 3, nullable: true })
  confidenceScore!: number | null;

  @Column({ name: 'review_status', type: 'varchar', nullable: true })
  reviewStatus!: ReviewStatus | null;

  // Only set for tipo 'segundo_turno_cenario': the name of the opposing
  // candidato in that simulated pairing, as extracted from the PDF. Denormalized
  // onto each row (rather than a shared cenario grouping key) so a single
  // quesito row is self-describing without joining against its sibling row.
  @Column({ name: 'adversario_nome_extraido', type: 'text', nullable: true })
  adversarioNomeExtraido!: string | null;
}
