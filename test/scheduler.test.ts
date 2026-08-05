import { startIntervalScheduler } from '../src/scheduler';

describe('startIntervalScheduler', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs the pipeline immediately on start, then again once per interval', async () => {
    const runPipeline = jest.fn().mockResolvedValue(undefined);

    const handle = startIntervalScheduler(runPipeline, 1000);
    await Promise.resolve();
    expect(runPipeline).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(runPipeline).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(2000);
    await Promise.resolve();
    expect(runPipeline).toHaveBeenCalledTimes(4);

    handle.stop();
  });

  it('logs a rejected run instead of throwing, and keeps ticking on schedule', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const runPipeline = jest.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined);

    const handle = startIntervalScheduler(runPipeline, 1000);
    await Promise.resolve();
    await Promise.resolve();
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('scheduled run failed'), expect.any(Error));

    jest.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(runPipeline).toHaveBeenCalledTimes(2);

    handle.stop();
    errorSpy.mockRestore();
  });

  it('stops ticking once stop() is called', async () => {
    const runPipeline = jest.fn().mockResolvedValue(undefined);

    const handle = startIntervalScheduler(runPipeline, 1000);
    await Promise.resolve();
    expect(runPipeline).toHaveBeenCalledTimes(1);

    handle.stop();
    jest.advanceTimersByTime(5000);
    await Promise.resolve();
    expect(runPipeline).toHaveBeenCalledTimes(1);
  });
});
