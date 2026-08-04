import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePesquisasAndQuesitos1785803846306 implements MigrationInterface {
  name = 'CreatePesquisasAndQuesitos1785803846306';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "pesquisas" (
        "id" SERIAL PRIMARY KEY,
        "protocolo" varchar NOT NULL UNIQUE,
        "instituto" varchar NOT NULL,
        "contratante" text,
        "pagante" text,
        "cargo" varchar NOT NULL,
        "uf" varchar(2) NOT NULL,
        "abrangencia" varchar NOT NULL,
        "dataInicioCampo" date,
        "dataFimCampo" date,
        "dataRegistro" date NOT NULL,
        "status" varchar NOT NULL DEFAULT 'pending_result',
        "fonteResultado" varchar,
        "resultPdfUrl" text,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "quesitos" (
        "id" SERIAL PRIMARY KEY,
        "pesquisa_id" integer NOT NULL REFERENCES "pesquisas"("id") ON DELETE CASCADE,
        "tipo" varchar NOT NULL,
        "candidato_nome_extraido" varchar NOT NULL,
        "partido" text,
        "percentual" numeric(5,2) NOT NULL,
        "candidato_id" integer,
        "confidence_score" numeric(4,3),
        "review_status" varchar
      );
    `);

    await queryRunner.query(`CREATE INDEX "IDX_quesitos_pesquisa_id" ON "quesitos" ("pesquisa_id");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "quesitos";`);
    await queryRunner.query(`DROP TABLE "pesquisas";`);
  }
}
