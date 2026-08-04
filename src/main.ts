import 'reflect-metadata';
import { createApp } from './app';
import dataSource from './db/dataSource';
import { TypeOrmPesquisasStore } from './pesquisas/typeOrmPesquisasStore';
import { TypeOrmQuesitosStore } from './pesquisas/typeOrmQuesitosStore';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const API_KEY = process.env.API_KEY;

async function main(): Promise<void> {
  if (!API_KEY) {
    throw new Error('API_KEY environment variable is required');
  }

  await dataSource.initialize();

  const app = createApp({
    db: dataSource,
    pesquisasStore: new TypeOrmPesquisasStore(dataSource),
    quesitosStore: new TypeOrmQuesitosStore(dataSource),
    apiKey: API_KEY,
  });
  app.listen(PORT, () => {
    console.log(`llmParser listening on port ${PORT}`);
  });
}

main().catch((error: unknown) => {
  console.error('Failed to start llmParser', error);
  process.exit(1);
});
