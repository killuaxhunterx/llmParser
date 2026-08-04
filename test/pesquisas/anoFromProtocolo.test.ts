import { anoFromProtocolo } from '../../src/pesquisas/anoFromProtocolo';

describe('anoFromProtocolo', () => {
  it('extracts the trailing year from a hyphen/slash-separated protocolo', () => {
    expect(anoFromProtocolo('BR-08602/2026')).toBe(2026);
  });

  it('extracts the trailing year from a separator-free protocolo', () => {
    expect(anoFromProtocolo('AC007182026')).toBe(2026);
  });
});
