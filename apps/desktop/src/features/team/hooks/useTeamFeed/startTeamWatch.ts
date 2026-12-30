import type { WorkspaceId } from '@goodboy/types';
import { toCommandError } from '../../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../../store';
import { isTeamKeyKind } from '../../rows/isTeamKeyKind';
import { teamReader } from '../../teamReader';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type ErrorParams = {
  readonly error: unknown;
};

const warn = ({ error }: ErrorParams): void => console.warn('reading Slack for Team failed', error);

export const startTeamWatch = ({ workspaceId }: Params): (() => void) => {
  const wanted = new Set<string>();
  let isLive = true;
  let isReady = false;
  let isReading = false;
  let unlisten: (() => void) | null = null;

  const readWanted = async (): Promise<void> => {
    if (isReading || !isReady) {
      return;
    }
    isReading = true;
    try {
      for (const channelId of wanted) {
        wanted.delete(channelId);
        const snapshot = await teamReader.snapshot({ workspaceId, channelId });
        if (!isLive) {
          return;
        }
        if (snapshot !== null) {
          await useAppStore.getState().applySlackSnapshot({ workspaceId, channelId, snapshot });
        }
      }
    } catch (error: unknown) {
      warn({ error });
    } finally {
      isReading = false;
    }
  };

  const start = async (): Promise<void> => {
    const stop = await teamReader.onChanged({
      onChanged: ({ channelId }) => {
        wanted.add(channelId);
        void readWanted();
      },
    });
    if (!isLive) {
      stop();
      return;
    }
    unlisten = stop;
    try {
      const person = await teamReader.watch({ workspaceId });
      if (!isLive || person === null) {
        return;
      }
      const snapshot = await teamReader.snapshot({ workspaceId, channelId: null });
      if (!isLive || snapshot === null) {
        return;
      }
      const { teamId, userId } = person;
      await useAppStore
        .getState()
        .startTeamFeed({ workspaceId, person: { source: 'slack', teamId, userId }, snapshot });
      await useAppStore.getState().noteTeamFailure({ workspaceId, failure: null });
      isReady = true;
      void readWanted();
    } catch (error: unknown) {
      if (!isLive) {
        return;
      }
      warn({ error });
      const failure = isTeamKeyKind({ kind: toCommandError(error).kind }) ? 'key' : 'away';
      void useAppStore.getState().noteTeamFailure({ workspaceId, failure });
    }
  };

  void start().catch((error: unknown) => warn({ error }));

  return () => {
    isLive = false;
    unlisten?.();
    void teamReader.watch({ workspaceId: null }).catch((error: unknown) => warn({ error }));
  };
};
