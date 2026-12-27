import { useEffect, useState } from 'react';
import { mockSceneIpc } from './mockSceneIpc';
import { useSceneClicks } from './audit/useSceneClicks';
import { linkedTasksOf } from './linkedTasksOf';
import { workspaceTrackerBindings } from './workspaceInboxSeed';
import { useAppStore } from '../../../../store';
import { SessionOverviewPane } from '../../../../features/session/components/SessionOverviewPane';
import { SESSION, finishActivityRuns, seedActivityRunScene } from './activityRunSeed';
import { ShellFrame, seedShellChrome } from './shellChrome';

type TaskLinksState = 'idle' | 'none' | 'open' | 'undo';

type Props = {
  readonly state?: TaskLinksState;
};

const CLICK_MS = 250;

const CLICKS: Readonly<Record<TaskLinksState, ReadonlyArray<string>>> = {
  idle: [],
  none: ['Link a task'],
  open: ['Show all', 'Earlier'],
  undo: ['Show all', 'Unlink HBL-398'],
};

const { tasks, issues } = linkedTasksOf({ sessionId: SESSION.id });

export const TaskLinksScene = ({ state = 'idle' }: Props) => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedActivityRunScene();
    finishActivityRuns();
    seedShellChrome({
      session: SESSION,
      siblings: [],
      branches: {},
      telemetryAt: SESSION.updatedAt,
      lens: null,
    });
    mockSceneIpc((command, args) => {
      if (command === 'db_transaction') {
        const statements: unknown =
          args !== undefined && 'statements' in args ? args.statements : null;
        return {
          status: 'committed',
          results: Array.isArray(statements)
            ? statements.map(() => ({ rowsAffected: 1, rows: [] }))
            : [],
        };
      }
      if (command === 'linear_fetch_assigned_issues') {
        return issues;
      }
      if (command === 'db_select') {
        return [];
      }
      if (command === 'db_execute') {
        return { rowsAffected: 1 };
      }
      return null;
    });
    const { workspaceId, id: sessionId } = SESSION;
    useAppStore.setState((current) => ({
      sessionExternalTasks: { [sessionId]: state === 'none' ? [] : tasks },
      sessionGithub: {},
      sessionEvents: { [sessionId]: [] },
      workspaceIntegrations: {
        ...current.workspaceIntegrations,
        [workspaceId]: workspaceTrackerBindings({ workspaceId, now: SESSION.createdAt }).filter(
          (binding) => binding.provider === 'linear',
        ),
      },
      undoStack: [],
      undoNotices: [],
    }));
    setIsReady(true);
  }, [state]);
  useSceneClicks({
    isReady: isReady && state !== 'idle',
    labels: CLICKS[state],
    selector: 'button',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });
  if (!isReady) {
    return null;
  }
  const session = {
    ...SESSION,
    state: { kind: 'idle', lastActivityAt: SESSION.updatedAt },
  } satisfies typeof SESSION;
  return <ShellFrame session={session} main={<SessionOverviewPane session={session} />} />;
};
