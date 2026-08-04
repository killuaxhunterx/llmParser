import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFailureReasonToPesquisas1785883057448 implements MigrationInterface {
  name = 'AddFailureReasonToPesquisas1785883057448';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "pesquisas" ADD COLUMN "failureReason" text;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "pesquisas" DROP COLUMN "failureReason";`);
  }
}
