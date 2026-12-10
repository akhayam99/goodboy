import { create } from 'zustand';
import type { CallNotice } from './callNoticeTypes';

type CallNoticeState = {
  readonly notices: ReadonlyArray<CallNotice>;
};

export const useCallNoticeStore = create<CallNoticeState>(() => ({
  notices: [],
}));
