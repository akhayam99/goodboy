import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';

const STATE_EVENT = 'meeting-recorder-state';

type StateParams = {
  readonly onSnapshot: (snapshot: MeetingRecorderSnapshot) => void;
};

export const meetingRecorderEvents = {
  states: async ({ onSnapshot }: StateParams): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) {
      return () => undefined;
    }
    return listen<MeetingRecorderSnapshot>(STATE_EVENT, ({ payload }) => onSnapshot(payload));
  },
};
