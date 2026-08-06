import type { MigrationInterface, QueryRunner } from 'typeorm';

// know-hyper-cube's sq_candidato (the source of candidato_id matches) runs up
// to 12 digits — e.g. 280001734029 — which overflows Postgres's 32-bit
// integer (max 2147483647). See PgCandidatoMatcher, which casts it to bigint
// on the read side; this widens the write side to match.
export class WidenQuesitosCandidatoIdToBigint1785939441197 implements MigrationInterface {
  name = 'WidenQuesitosCandidatoIdToBigint1785939441197';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "quesitos" ALTER COLUMN "candidato_id" TYPE bigint;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "quesitos" ALTER COLUMN "candidato_id" TYPE integer;`);
  }
}
