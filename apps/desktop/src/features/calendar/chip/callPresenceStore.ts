import type { CallPresenceSnapshot } from '@goodboy/types';
import { create } from 'zustand';

type CallPresenceState = {
  readonly snapshot: CallPresenceSnapshot | null;
};

export const useCallPresenceStore = create<CallPresenceState>(() => ({
  snapshot: null,
}));
