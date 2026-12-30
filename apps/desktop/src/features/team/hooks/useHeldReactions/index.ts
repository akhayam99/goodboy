import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { teamReactionKeyOf } from '../../../../store/slices/team/teamReactionKeyOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly messageTs: string;
};

const ON = '+';
const OFF = '-';

export const useHeldReactions = ({
  workspaceId,
  thread: { channelId, threadTs },
  messageTs,
}: Params): ReadonlyMap<string, boolean> => {
  const prefix = teamReactionKeyOf({ workspaceId, channelId, threadTs, messageTs, name: '' });
  const held = useAppStore(
    useShallow((state) =>
      Object.entries(state.teamReactions)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, isOn]) => `${isOn === true ? ON : OFF}${key.slice(prefix.length)}`),
    ),
  );
  return useMemo(
    () => new Map(held.map((entry) => [entry.slice(1), entry.startsWith(ON)])),
    [held],
  );
};
