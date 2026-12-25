import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';

type Params = {
  readonly sessionId: SessionId;
  readonly liveId: string;
};

export const rowOfLiveTab = ({ sessionId, liveId }: Params): string | null => {
  const bound = Object.entries(useAppStore.getState().browserLiveTabs[sessionId] ?? {});
  return bound.find(([, candidate]) => candidate === liveId)?.[0] ?? null;
};
