import { HEALTHY_CHECK_MS } from '@goodboy/core/providers';
import type { AppStore } from '../../store';
import { nextCheckDelayOf } from './nextCheckDelayOf';

const FIRST_CHECK_MS = 2_000;

type Checked = Pick<AppStore, 'providerAvailability' | 'checkProviderAvailability'>;

type ScheduleParams = {
  readonly delayMs: number;
};

type Params = {
  readonly getState: () => Checked;
  readonly subscribe: (listener: () => void) => () => void;
  readonly nowMs?: () => number;
};

export const startAvailabilityChecks = ({
  getState,
  subscribe,
  nowMs = Date.now,
}: Params): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let isStopped = false;
  let isRunning = false;
  let seen = getState().providerAvailability;
  const schedule = ({ delayMs }: ScheduleParams): void => {
    if (timer !== null) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      void run();
    }, delayMs);
  };
  const run = async (): Promise<void> => {
    isRunning = true;
    let delayMs = HEALTHY_CHECK_MS;
    try {
      await getState().checkProviderAvailability();
      delayMs = nextCheckDelayOf({ availability: getState().providerAvailability, nowMs: nowMs() });
    } catch {
      delayMs = HEALTHY_CHECK_MS;
    }
    isRunning = false;
    if (!isStopped) {
      schedule({ delayMs });
    }
  };
  schedule({ delayMs: FIRST_CHECK_MS });
  const unsubscribe = subscribe(() => {
    const current = getState().providerAvailability;
    if (current === seen || isRunning || isStopped) {
      return;
    }
    seen = current;
    schedule({ delayMs: nextCheckDelayOf({ availability: current, nowMs: nowMs() }) });
  });
  return () => {
    isStopped = true;
    unsubscribe();
    if (timer !== null) {
      clearTimeout(timer);
    }
  };
};
