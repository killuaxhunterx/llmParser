import { backfillYears } from '../../src/tse/backfillYears';

describe('backfillYears', () => {
  it('returns every election year from since up to (not including) the current cycle year', () => {
    expect(backfillYears(2026, 2012)).toEqual([2012, 2014, 2016, 2018, 2020, 2022, 2024]);
  });

  it('skips odd years, which the TSE publishes no dataset for', () => {
    expect(backfillYears(2020, 2015)).toEqual([2016, 2018]);
  });

  it('returns an empty array when since is not before the current cycle year', () => {
    expect(backfillYears(2026, 2026)).toEqual([]);
    expect(backfillYears(2026, 2027)).toEqual([]);
  });

  it('defaults since to 2012', () => {
    expect(backfillYears(2013)).toEqual([2012]);
  });
});
