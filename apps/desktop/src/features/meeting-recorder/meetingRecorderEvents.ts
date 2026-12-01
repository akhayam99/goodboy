import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { CallPresenceSnapshot, MeetingRecorderSnapshot } from '@goodboy/types';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';

const STATE_EVENT = 'meeting-recorder-state';
const PRESENCE_EVENT = 'call-presence';

type StateParams = {
  readonly onSnapshot: (snapshot: MeetingRecorderSnapshot) => void;
};

type PresenceParams = {
  readonly onSnapshot: (snapshot: CallPresenceSnapshot) => void;
};

export const meetingRecorderEvents = {
  states: async ({ onSnapshot }: StateParams): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) {
      return () => undefined;
    }
    return listen<MeetingRecorderSnapshot>(STATE_EVENT, ({ payload }) => onSnapshot(payload));
  },
  presences: async ({ onSnapshot }: PresenceParams): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) {
      return () => undefined;
    }
    return listen<CallPresenceSnapshot>(PRESENCE_EVENT, ({ payload }) => onSnapshot(payload));
  },
};
