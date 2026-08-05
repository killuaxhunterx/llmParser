import { anoFromProtocolo } from './anoFromProtocolo';
import type { PendingPesquisa } from './pesquisasStore';

export interface PesquisasByCycle {
  currentCycle: PendingPesquisa[];
  historical: PendingPesquisa[];
}

/**
 * Splits a set of pesquisas by whether their protocolo's embedded year
 * matches the current election cycle — used to keep the current cycle's
 * extraction queue always draining ahead of historical backfill (see
 * runDailyPipeline).
 */
export function partitionByCycle(pesquisas: readonly PendingPesquisa[], cycleYear: number): PesquisasByCycle {
  const currentCycle: PendingPesquisa[] = [];
  const historical: PendingPesquisa[] = [];
  for (const pesquisa of pesquisas) {
    (anoFromProtocolo(pesquisa.protocolo) === cycleYear ? currentCycle : historical).push(pesquisa);
  }
  return { currentCycle, historical };
}
