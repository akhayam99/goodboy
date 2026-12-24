import { useMemo } from 'react';
import type { Agent, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import type { BrowserLend } from '../../../../store/slices/browser-lend/types';
import { browserWorkerOf } from '../../browserWorkerOf';
import type { BrowserWorker } from '../../types';

type Params = {
  readonly sessionId: SessionId;
  readonly lends: Readonly<Record<string, BrowserLend>> | undefined;
};

const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];
const NO_AGENTS: ReadonlyArray<Agent> = [];
const NO_LENDS: Readonly<Record<string, BrowserLend>> = {};

export const useBrowserWorkers = ({
  sessionId,
  lends = NO_LENDS,
}: Params): ReadonlyMap<string, BrowserWorker> => {
  const hasLend = Object.keys(lends).length > 0;
  const views = useAppStore((state) =>
    hasLend ? (state.autoTreeViews[sessionId] ?? NO_VIEWS) : NO_VIEWS,
  );
  const agents = useAppStore((state) =>
    hasLend ? (state.sessionPhaseRuns[sessionId] ?? NO_AGENTS) : NO_AGENTS,
  );
  const start = useAppStore((state) => state.browserStarts[sessionId]);
  return useMemo(
    () =>
      new Map(
        Object.keys(lends).flatMap((tabId): ReadonlyArray<readonly [string, BrowserWorker]> => {
          const worker = browserWorkerOf({ views, agents, start, tabId });
          return worker === null ? [] : [[tabId, worker]];
        }),
      ),
    [agents, lends, start, views],
  );
};
