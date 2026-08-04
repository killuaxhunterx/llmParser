import { normalizeProtocolo } from '../../src/resultSources/normalizeProtocolo';

describe('normalizeProtocolo', () => {
  it('strips the hyphen and slash from the external UF-#####/YYYY form', () => {
    expect(normalizeProtocolo('RJ-02770/2026')).toBe('RJ027702026');
  });

  it('leaves the TSE CSV raw form unchanged (already separator-free)', () => {
    expect(normalizeProtocolo('AC007182026')).toBe('AC007182026');
  });

  it('produces the same key for both forms of the same protocolo', () => {
    expect(normalizeProtocolo('BR-08602/2026')).toBe(normalizeProtocolo('BR086022026'));
  });

  it('uppercases lowercase input', () => {
    expect(normalizeProtocolo('rj-02770/2026')).toBe('RJ027702026');
  });
});
