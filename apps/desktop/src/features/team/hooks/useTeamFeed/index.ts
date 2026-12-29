import type { WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { listenDataChanged } from '../../../../shared/lib/dataChanged';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { useAppStore } from '../../../../store';
import { startTeamWatch } from './startTeamWatch';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly slackKey: string;
};

const EVERY_MINUTE_MS = 60_000;

export const useTeamFeed = ({ workspaceId, slackKey }: Params): void => {
  const failure = useAppStore((state) => state.teamFailures[workspaceId] ?? null);
  const looks = useAppStore((state) => state.teamLooks[workspaceId] ?? 0);
  const lookAtTeamAgain = useAppStore((state) => state.lookAtTeamAgain);

  useEffect(() => startTeamWatch({ workspaceId }), [workspaceId, slackKey, looks]);

  useEffect(() => {
    if (failure === null) {
      return;
    }
    const again = (): void => lookAtTeamAgain({ workspaceId });
    window.addEventListener('focus', again);
    const stop =
      failure === 'away'
        ? startPoll({ run: again, everyMs: EVERY_MINUTE_MS, gate: 'always', isImmediate: false })
        : null;
    return () => {
      window.removeEventListener('focus', again);
      stop?.();
    };
  }, [failure, lookAtTeamAgain, workspaceId]);

  useEffect(() => {
    const tick = (): void => void useAppStore.getState().tickTeam({ workspaceId, now: Date.now() });
    window.addEventListener('focus', tick);
    const stop = startPoll({
      run: tick,
      everyMs: EVERY_MINUTE_MS,
      gate: 'visible',
      isImmediate: false,
    });
    return () => {
      window.removeEventListener('focus', tick);
      stop();
    };
  }, [workspaceId]);

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    void listenDataChanged({
      onChange: ({ kind }) => {
        if (kind === 'team') {
          void useAppStore.getState().loadTeamMarks({ workspaceId });
        }
      },
    }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
    });
    return () => {
      isLive = false;
      unlisten?.();
    };
  }, [workspaceId]);
};
