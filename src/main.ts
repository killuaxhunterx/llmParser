import 'reflect-metadata';
import { createApp } from './app';
import { PgCandidatoMatcher } from './candidatos/pgCandidatoMatcher';
import cuboDataSource from './db/cuboDataSource';
import dataSource from './db/dataSource';
import { OpenAiLlmExtractor } from './llm/openAiLlmExtractor';
import type { PesquisasStore } from './pesquisas/pesquisasStore';
import { runDailyPipeline, type DailyPipelineDeps } from './pesquisas/runDailyPipeline';
import { runHistoricalBackfillDiscovery } from './pesquisas/runHistoricalBackfillDiscovery';
import { TypeOrmExtractionWriter } from './pesquisas/typeOrmExtractionWriter';
import { TypeOrmPesquisasStore } from './pesquisas/typeOrmPesquisasStore';
import { TypeOrmQuesitosStore } from './pesquisas/typeOrmQuesitosStore';
import { createAtlasIntelAdapter } from './resultSources/atlasintel/atlasIntelAdapter';
import { createIpsosIpecAdapter } from './resultSources/ipsosIpec/ipsosIpecAdapter';
import { createParanaPesquisasAdapter } from './resultSources/paranaPesquisas/paranaPesquisasAdapter';
import { createPoder360Adapter } from './resultSources/poder360/poder360Adapter';
import { createQuaestAdapter } from './resultSources/quaest/quaestAdapter';
import { startIntervalScheduler } from './scheduler';
import { backfillYears } from './tse/backfillYears';
import { fetchTseCatalog } from './tse/fetchTseCatalog';
import { fetchTseCatalogRange } from './tse/fetchTseCatalogRange';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const API_KEY = process.env.API_KEY;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
// Historical TSE data essentially never changes once published (unlike the
// current cycle, which gains new registrations daily) — a weekly recheck is
// plenty, and keeps backfill's own discovery cost off the daily path.
const BACKFILL_DISCOVERY_INTERVAL_MS = 7 * ONE_DAY_MS;
// The election cycle llmParser is currently tracking — see anoFromProtocolo
// and the parent PRD's "current 2026 cycle" framing. Everything from
// backfillYears(CURRENT_CYCLE_YEAR) and earlier is historical backfill.
const CURRENT_CYCLE_YEAR = 2026;

async function runScheduledPipeline(deps: DailyPipelineDeps): Promise<void> {
  const after = new Date(Date.now() - ONE_DAY_MS);
  const result = await runDailyPipeline(deps, after, CURRENT_CYCLE_YEAR);
  console.log(
    `Daily pipeline run complete: registered=${result.registered} matched=${result.matched} ` +
      `extracted=${result.extracted.length} failed=${result.failed.length} errors=${result.errors.length}`,
  );
}

async function runScheduledHistoricalBackfillDiscovery(pesquisasStore: PesquisasStore): Promise<void> {
  const years = backfillYears(CURRENT_CYCLE_YEAR);
  const result = await runHistoricalBackfillDiscovery(pesquisasStore, () => fetchTseCatalogRange(years));
  console.log(`Historical backfill discovery complete: registered=${result.registered} errors=${result.errors.length}`);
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
    extractionWriter: new TypeOrmExtractionWriter(dataSource),
    extractor: new OpenAiLlmExtractor(),
    candidatoMatcher: new PgCandidatoMatcher(cuboDataSource),
    adapters: [
      createAtlasIntelAdapter(),
      createPoder360Adapter(),
      createParanaPesquisasAdapter(),
      createIpsosIpecAdapter(),
      createQuaestAdapter(),
    ],
    fetchCatalog: () => fetchTseCatalog(CURRENT_CYCLE_YEAR),
  };
  startIntervalScheduler(() => runScheduledPipeline(pipelineDeps), ONE_DAY_MS);
  startIntervalScheduler(() => runScheduledHistoricalBackfillDiscovery(pesquisasStore), BACKFILL_DISCOVERY_INTERVAL_MS);
}

main().catch((error: unknown) => {
  console.error('Failed to start llmParser', error);
  process.exit(1);
});
