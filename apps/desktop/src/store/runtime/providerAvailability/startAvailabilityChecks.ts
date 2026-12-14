import { FIRST_RECHECK_MS, MAX_RECHECK_MS } from '@goodboy/core/providers';
import type { AppStore } from '../../store';
import { nextCheckDelayOf } from './nextCheckDelayOf';

const FIRST_CHECK_MS = 2_000;

type Checked = Pick<AppStore, 'providerAvailability' | 'checkProviderAvailability'>;

type ScheduleParams = {
  readonly delayMs: number;
};

type Params = {
  readonly getState: () => Checked;
  readonly nowMs?: () => number;
};

export const startAvailabilityChecks = ({ getState, nowMs = Date.now }: Params): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let isStopped = false;
  let failedChecks = 0;
  const schedule = ({ delayMs }: ScheduleParams): void => {
    timer = setTimeout(() => {
      timer = null;
      void run();
    }, delayMs);
  };
  const run = async (): Promise<void> => {
    let delayMs: number;
    try {
      await getState().checkProviderAvailability();
      failedChecks = 0;
      delayMs = nextCheckDelayOf({ availability: getState().providerAvailability, nowMs: nowMs() });
    } catch {
      failedChecks += 1;
      delayMs = Math.min(MAX_RECHECK_MS, FIRST_RECHECK_MS * 2 ** (failedChecks - 1));
    }
    if (!isStopped) {
      schedule({ delayMs });
    }
  };
  schedule({ delayMs: FIRST_CHECK_MS });
  return () => {
    isStopped = true;
    if (timer !== null) {
      clearTimeout(timer);
    }
  };
};
