import { fetchTseCatalog } from './fetchTseCatalog';
import type { TseCatalogEntry } from './tseCatalogEntry';

/**
 * Thin I/O wrapper: fetches fetchTseCatalog for every given year and
 * concatenates the results, for backfill's multi-year historical discovery
 * (see backfillYears). Not every year on the TSE's CDN necessarily has a
 * dataset published — one year's fetch failing (missing zip, transient
 * error) is logged and skipped rather than aborting the whole range, the
 * same isolation already used per-adapter in discoverAndMatchAllResults.
 */
export async function fetchTseCatalogRange(years: readonly number[]): Promise<TseCatalogEntry[]> {
  const settled = await Promise.allSettled(years.map((year) => fetchTseCatalog(year)));

  const catalogs = settled.map((result, index) => {
    if (result.status === 'fulfilled') return result.value;
    console.error(`fetchTseCatalogRange: fetching year ${years[index]} failed`, result.reason);
    return [];
  });

  return catalogs.flat();
}
