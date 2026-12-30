import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useCallback, useEffect } from 'react';
import { closeShellPanel } from '../../../../shared/shellFocus/closeShellPanel';
import { useAppStore } from '../../../../store';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
};

export type TeamAsideDoor = {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
};

export const useTeamAside = ({
  workspaceId,
  thread: { channelId, threadTs },
}: Params): TeamAsideDoor => {
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const isKept = useAppStore((state) => state.teamAsides[key]?.isOpen === true);
  const putTeamAside = useAppStore((state) => state.putTeamAside);
  const isFidoOpen = useAppStore((state) => selectGridTool({ state, kind: 'assistant' }) !== null);

  const close = useCallback(
    (): void => putTeamAside({ workspaceId, channelId, threadTs, isOpen: false }),
    [putTeamAside, workspaceId, channelId, threadTs],
  );
  const open = useCallback((): void => {
    closeShellPanel({ key: 'assistant' });
    putTeamAside({ workspaceId, channelId, threadTs, isOpen: true });
  }, [putTeamAside, workspaceId, channelId, threadTs]);

  useEffect(() => {
    if (isFidoOpen && isKept) {
      close();
    }
  }, [isFidoOpen, isKept, close]);

  return { isOpen: isKept && !isFidoOpen, open, close };
};
