import { normalizeProtocolo } from '../resultSources/normalizeProtocolo';

/**
 * The TSE protocolo's trailing 4 digits are the registration year (e.g.
 * "BR-08602/2026" -> 2026), which doubles as the election cycle year used
 * to scope candidato matching against cubo_fato_candidato.
 */
export function anoFromProtocolo(protocolo: string): number {
  return Number(normalizeProtocolo(protocolo).slice(-4));
}
