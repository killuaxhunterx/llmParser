import { isolatedStep } from '../../src/pesquisas/isolatedStep';

describe('isolatedStep', () => {
  it('returns the step result and no error when the step succeeds', async () => {
    const [value, error] = await isolatedStep('some step', async () => 42);

    expect(value).toBe(42);
    expect(error).toBeUndefined();
  });

  it('catches a rejection, logs it, and returns a formatted error instead of throwing', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const [value, error] = await isolatedStep('TSE catalog discovery failed', async () => {
      throw new Error('HTTP 503');
    });

    expect(value).toBeUndefined();
    expect(error).toBe('TSE catalog discovery failed: HTTP 503');
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('TSE catalog discovery failed: HTTP 503'));
    errorSpy.mockRestore();
  });

  it('formats a non-Error rejection reason via String()', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const [, error] = await isolatedStep('some step', async () => {
      throw 'plain string reason';
    });

    expect(error).toBe('some step: plain string reason');
    errorSpy.mockRestore();
  });
});
