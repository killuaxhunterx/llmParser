import { backfillYears } from '../../src/tse/backfillYears';

describe('backfillYears', () => {
  it('returns every year from since up to (not including) the current cycle year', () => {
    expect(backfillYears(2026, 2012)).toEqual([
      2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025,
    ]);
  });

  it('returns an empty array when since is not before the current cycle year', () => {
    expect(backfillYears(2026, 2026)).toEqual([]);
    expect(backfillYears(2026, 2027)).toEqual([]);
  });

  it('defaults since to 2012', () => {
    expect(backfillYears(2013)).toEqual([2012]);
  });
});
