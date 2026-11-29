import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import type { ModelStatus } from './transcribeTypes';

const MODEL_EVENT = 'transcribe-model';
const SPEAKERS_EVENT = 'transcribe-speakers';

type StatusParams = {
  readonly onStatus: (status: ModelStatus) => void;
};

type SpeakersParams = {
  readonly onMatched: () => void;
};

export const transcribeEvents = {
  statuses: async ({ onStatus }: StatusParams): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) {
      return () => undefined;
    }
    return listen<ModelStatus>(MODEL_EVENT, ({ payload }) => onStatus(payload));
  },
  speakers: async ({ onMatched }: SpeakersParams): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) {
      return () => undefined;
    }
    return listen<unknown>(SPEAKERS_EVENT, () => onMatched());
  },
};
