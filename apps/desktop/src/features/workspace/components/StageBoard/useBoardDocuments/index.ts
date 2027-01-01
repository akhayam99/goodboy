import { useEffect } from 'react';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly isReady: boolean;
};

export const useBoardDocuments = ({ sessions, isReady }: Params): void => {
  const loadDocumentsOfSessions = useAppStore((state) => state.loadDocumentsOfSessions);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    void loadDocumentsOfSessions().catch((error: unknown) =>
      console.error('[board] documents failed', error),
    );
  }, [isReady, loadDocumentsOfSessions, sessions]);
};
