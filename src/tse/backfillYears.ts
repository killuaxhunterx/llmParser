/**
 * TSE bulk data is published per calendar year (see fetchTseCatalog). The
 * daily pipeline covers the current election cycle's own year; backfill
 * covers every year on file before it — 2012 onward, per the parent PRD's
 * coverage goal ("Coverage spans the full TSE history on file (2012
 * onward)").
 */
export function backfillYears(currentCycleYear: number, since = 2012): number[] {
  const years: number[] = [];
  for (let year = since; year < currentCycleYear; year++) {
    years.push(year);
  }
  return years;
}
