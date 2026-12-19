import { formatError } from '@goodboy/ui';
import type { TaskModelPreference } from '@goodboy/types';
import { closeWarmProcess } from './closeWarmProcess';
import { isWarmable } from './isWarmable';
import { startWarmProcess } from './startWarmProcess';
import { warmKeyOf } from './warmKeyOf';

export const SPARE_IDLE_MS = 10 * 60 * 1000;

type SpareParams = {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
};

type Spare = {
  readonly key: string;
  readonly processId: Promise<string | null>;
};

type ReleaseParams = {
  readonly held: Spare;
};

export type WarmPool = {
  readonly ensure: (params: SpareParams) => void;
  readonly take: (params: SpareParams) => Promise<string | null>;
  readonly close: () => void;
};

const startedOrNull = async ({ model, systemPrompt }: SpareParams): Promise<string | null> => {
  try {
    return await startWarmProcess({ model, systemPrompt });
  } catch (error) {
    console.warn(`voice warm start failed, rounds run one-shot: ${formatError(error)}`);
    return null;
  }
};

export const createWarmPool = (): WarmPool => {
  let spare: Spare | null = null;
  let idle: ReturnType<typeof setTimeout> | null = null;

  const stopIdle = (): void => {
    if (idle !== null) {
      clearTimeout(idle);
      idle = null;
    }
  };

  const release = ({ held }: ReleaseParams): void => {
    void held.processId.then((processId) => {
      if (processId !== null) {
        closeWarmProcess({ processId });
      }
    });
  };

  const close = (): void => {
    stopIdle();
    const held = spare;
    spare = null;
    if (held !== null) {
      release({ held });
    }
  };

  const ensure = ({ model, systemPrompt }: SpareParams): void => {
    if (!isWarmable({ model })) {
      close();
      return;
    }
    const key = warmKeyOf({ model, systemPrompt });
    if (spare !== null && spare.key !== key) {
      close();
    }
    if (spare === null) {
      spare = { key, processId: startedOrNull({ model, systemPrompt }) };
    }
    stopIdle();
    idle = setTimeout(close, SPARE_IDLE_MS);
  };

  const take = async ({ model, systemPrompt }: SpareParams): Promise<string | null> => {
    const held = spare;
    if (held === null || held.key !== warmKeyOf({ model, systemPrompt })) {
      return null;
    }
    stopIdle();
    spare = null;
    return held.processId;
  };

  return { ensure, take, close };
};
