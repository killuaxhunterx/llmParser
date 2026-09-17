import 'reflect-metadata';
import dataSource from '../db/dataSource';
import { backfillDataDivulgacao } from '../pesquisas/backfillDataDivulgacao';
import { TypeOrmPesquisasStore } from '../pesquisas/typeOrmPesquisasStore';
import { createAtlasIntelAdapter } from '../resultSources/atlasintel/atlasIntelAdapter';
import { createIpsosIpecAdapter } from '../resultSources/ipsosIpec/ipsosIpecAdapter';
import { createParanaPesquisasAdapter } from '../resultSources/paranaPesquisas/paranaPesquisasAdapter';
import { createPoder360Adapter } from '../resultSources/poder360/poder360Adapter';
import { createQuaestAdapter } from '../resultSources/quaest/quaestAdapter';

// One-off, manually-run backfill (see issue: Extract and backfill
// data_divulgacao per result source) — not part of the daily scheduler.
// Best-effort and idempotent: safe to re-run, since it only ever targets
// pesquisas still missing data_divulgacao, and re-running gains nothing for
// one that stayed unresolved unless the source's own listing changes.
async function main(): Promise<void> {
  await dataSource.initialize();

  const store = new TypeOrmPesquisasStore(dataSource);
  const adapters = [
    createAtlasIntelAdapter(),
    createPoder360Adapter(),
    createParanaPesquisasAdapter(),
    createIpsosIpecAdapter(),
    createQuaestAdapter(),
  ];

  const result = await backfillDataDivulgacao(store, adapters);
  console.log(
    `Backfill data_divulgacao complete: backfilled=${result.backfilled} unresolved=${result.unresolved} errors=${result.errors.length}`,
  );

  await dataSource.destroy();
}

main().catch((error: unknown) => {
  console.error('Backfill data_divulgacao failed', error);
  process.exit(1);
});
