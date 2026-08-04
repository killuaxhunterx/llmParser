import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAdversarioToQuesitos1785863423572 implements MigrationInterface {
  name = 'AddAdversarioToQuesitos1785863423572';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "quesitos" ADD COLUMN "adversario_nome_extraido" text;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "quesitos" DROP COLUMN "adversario_nome_extraido";`);
  }
}
