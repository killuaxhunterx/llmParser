/**
 * TSE bulk data is published per calendar year (see fetchTseCatalog). The
 * daily pipeline covers the current election cycle's own year; backfill
 * covers every year on file before it — 2012 onward, per the parent PRD's
 * coverage goal ("Coverage spans the full TSE history on file (2012
 * onward)").
 *
 * Only election years are enumerated: Brazilian elections fall on even years
 * (municipal 2012/2016/2020/2024, general 2014/2018/2022/2026), and the TSE
 * publishes no pesquisa dataset for the odd years in between — including them
 * costs three guaranteed 404s per year.
 */
export function backfillYears(currentCycleYear: number, since = 2012): number[] {
  const years: number[] = [];
  for (let year = since; year < currentCycleYear; year++) {
    if (year % 2 === 0) years.push(year);
  }
  return years;
}
