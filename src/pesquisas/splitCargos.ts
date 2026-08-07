/**
 * Splits a Pesquisa's `cargo` field into its individual cargos — TSE
 * publishes joint-race pesquisas as a single comma-joined string (e.g.
 * "Governador, Senador"), per ADR-0001.
 */
export function splitCargos(cargo: string): string[] {
  return cargo.split(',').map((c) => c.trim());
}
