import type { Meeting } from '@goodboy/types';
import { create } from 'zustand';

type StartedMeetingState = {
  readonly byEventId: Readonly<Record<string, Meeting>>;
};

export const useStartedMeetingStore = create<StartedMeetingState>(() => ({
  byEventId: {},
}));
