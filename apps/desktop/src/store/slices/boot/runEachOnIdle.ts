import { waitForIdle } from '../search-index/scheduleIdle';

type Params = {
  readonly tasks: ReadonlyArray<() => unknown>;
};

export const runEachOnIdle = async ({ tasks }: Params): Promise<void> => {
  for (const task of tasks) {
    await waitForIdle();
    try {
      await task();
    } catch (error) {
      console.error('background task failed', error);
    }
  }
};
