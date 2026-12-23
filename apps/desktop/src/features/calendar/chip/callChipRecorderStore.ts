import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { create } from 'zustand';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { HeardMark } from './heardMarkOf';

type CallChipRecorderState = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly receivedAt: number;
  readonly model: ModelStatus | null;
  readonly heard: HeardMark | null;
};

export const useCallChipRecorderStore = create<CallChipRecorderState>(() => ({
  snapshot: null,
  receivedAt: 0,
  model: null,
  heard: null,
}));
