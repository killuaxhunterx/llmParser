import 'reflect-metadata';
import { createApp } from './app';
import { PgCandidatoMatcher } from './candidatos/pgCandidatoMatcher';
import cuboDataSource from './db/cuboDataSource';
import dataSource from './db/dataSource';
import { OpenAiLlmExtractor } from './llm/openAiLlmExtractor';
import { TypeOrmPesquisasStore } from './pesquisas/typeOrmPesquisasStore';
import { TypeOrmQuesitosStore } from './pesquisas/typeOrmQuesitosStore';
import { runDailyPipeline, type DailyPipelineDeps } from './pesquisas/runDailyPipeline';
import { createAtlasIntelAdapter } from './resultSources/atlasintel/atlasIntelAdapter';
import { createIpsosIpecAdapter } from './resultSources/ipsosIpec/ipsosIpecAdapter';
import { createParanaPesquisasAdapter } from './resultSources/paranaPesquisas/paranaPesquisasAdapter';
import { createPoder360Adapter } from './resultSources/poder360/poder360Adapter';
import { startDailyScheduler } from './scheduler';
import { fetchTseCatalog } from './tse/fetchTseCatalog';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const API_KEY = process.env.API_KEY;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

async function runScheduledPipeline(deps: DailyPipelineDeps): Promise<void> {
  const after = new Date(Date.now() - ONE_DAY_MS);
  const result = await runDailyPipeline(deps, after);
  console.log(
    `Daily pipeline run complete: registered=${result.registered} matched=${result.matched} ` +
      `extracted=${result.extracted.length} failed=${result.failed.length} errors=${result.errors.length}`,
  );
}

async function main(): Promise<void> {
  if (!API_KEY) {
    throw new Error('API_KEY environment variable is required');
  }

  await Promise.all([dataSource.initialize(), cuboDataSource.initialize()]);

  const pesquisasStore = new TypeOrmPesquisasStore(dataSource);
  const quesitosStore = new TypeOrmQuesitosStore(dataSource);

  const app = createApp({ db: dataSource, pesquisasStore, quesitosStore, apiKey: API_KEY });
  app.listen(PORT, () => {
    console.log(`llmParser listening on port ${PORT}`);
  });

  const pipelineDeps: DailyPipelineDeps = {
    pesquisasStore,
    quesitosStore,
    extractor: new OpenAiLlmExtractor(),
    candidatoMatcher: new PgCandidatoMatcher(cuboDataSource),
    adapters: [createAtlasIntelAdapter(), createPoder360Adapter(), createParanaPesquisasAdapter(), createIpsosIpecAdapter()],
    fetchCatalog: fetchTseCatalog,
  };
  startDailyScheduler(() => runScheduledPipeline(pipelineDeps), ONE_DAY_MS);
}

main().catch((error: unknown) => {
  console.error('Failed to start llmParser', error);
  process.exit(1);
});
