import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { create } from 'zustand';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';

type CallChipRecorderState = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly receivedAt: number;
  readonly model: ModelStatus | null;
};

export const useCallChipRecorderStore = create<CallChipRecorderState>(() => ({
  snapshot: null,
  receivedAt: 0,
  model: null,
}));
