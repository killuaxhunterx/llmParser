import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';

dotenv.config();

// Read-only connection to know-hyper-cube's database, used only to query its
// cubo_fato_candidato table for candidato matching (see PgCandidatoMatcher).
// llmParser does not own this schema — no entities, no migrations.
const cuboDataSource = new DataSource({
  type: 'postgres',
  url: process.env.CUBO_DATABASE_URL,
  entities: [],
  migrations: [],
  synchronize: false,
});

export default cuboDataSource;
