import { useCallback, useEffect, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { isSessionCovered } from '../../../../../store/runtime/auto/browser/isSessionCovered';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';

type Params = {
  readonly sessionId: SessionId;
};

type Reading = {
  readonly workspaceId: WorkspaceId;
  readonly isEnded: boolean;
  readonly failure: string | null;
};

export type StartCover = Readonly<{
  isCovered: boolean | null;
  failure: string | null;
  isReadingAgain: boolean;
  readAgain: () => void;
}>;

const LEVEL_KEY = 'auto.level';
const UNREAD = "Couldn't read how far the agent goes in the browser";

export const useStartCover = ({ sessionId }: Params): StartCover => {
  const workspaceId = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const isKnown = useAppStore(
    (state) =>
      workspaceId === null || state.workspaceValues[workspaceId]?.[LEVEL_KEY] !== undefined,
  );
  const isCovered = useAppStore((state) => isSessionCovered({ state, sessionId }));
  const loadWorkspaceValue = useAppStore((state) => state.loadWorkspaceValue);
  const [reading, setReading] = useState<Reading | null>(null);

  const read = useCallback((): void => {
    if (workspaceId === null) {
      return;
    }
    setReading((last) => ({
      workspaceId,
      isEnded: false,
      failure: last?.workspaceId === workspaceId ? last.failure : null,
    }));
    const end = ({ failure }: Pick<Reading, 'failure'>): void =>
      setReading((last) =>
        last?.workspaceId === workspaceId ? { workspaceId, isEnded: true, failure } : last,
      );
    loadWorkspaceValue({ workspaceId, key: LEVEL_KEY })
      .then(() => end({ failure: null }))
      .catch((error: unknown) => end({ failure: `${UNREAD}. ${formatError(error)}` }));
  }, [loadWorkspaceValue, workspaceId]);

  useEffect(read, [read]);

  const own = reading?.workspaceId === workspaceId ? reading : null;
  const failure = isKnown ? null : (own?.failure ?? null);
  const hasAnswer = isKnown || (own !== null && own.isEnded && own.failure === null);
  return {
    isCovered: hasAnswer ? isCovered : null,
    failure,
    isReadingAgain: failure !== null && own?.isEnded === false,
    readAgain: read,
  };
};
