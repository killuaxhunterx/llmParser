import 'reflect-metadata';
import { createApp } from './app';
import dataSource from './db/dataSource';
import { TypeOrmPesquisasStore } from './pesquisas/typeOrmPesquisasStore';
import { TypeOrmQuesitosStore } from './pesquisas/typeOrmQuesitosStore';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

async function main(): Promise<void> {
  await dataSource.initialize();

  const app = createApp({
    db: dataSource,
    pesquisasStore: new TypeOrmPesquisasStore(dataSource),
    quesitosStore: new TypeOrmQuesitosStore(dataSource),
  });
  app.listen(PORT, () => {
    console.log(`llmParser listening on port ${PORT}`);
  });
}

main().catch((error: unknown) => {
  console.error('Failed to start llmParser', error);
  process.exit(1);
});
