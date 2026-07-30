import 'reflect-metadata';
import { createApp } from './app';
import dataSource from './db/dataSource';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

async function main(): Promise<void> {
  await dataSource.initialize();

  const app = createApp(dataSource);
  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`llmParser listening on port ${PORT}`);
  });
}

main().catch((error: unknown) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start llmParser', error);
  process.exit(1);
});
