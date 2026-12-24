import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { dockTerminalsInState } from '../../../terminal/dockTerminalsInState';
import { frontTerminalOf } from '../../../terminal/frontTerminalOf';
import { terminalFacts } from '../../../terminal/terminalFacts';
import { terminalWaitOf } from '../../../terminal/terminalWaitOf';
import type { TerminalWorktree } from '../../../terminal/terminalWorktrees';
import type { LookBase } from './lookParams';

type Params = LookBase & {
  readonly workspaceId: WorkspaceId | null;
};

type OwnerParams = {
  readonly worktree: TerminalWorktree;
};

const MAX_ROWS = 12;

const tabOwnerOf = ({ worktree }: OwnerParams): 'workspace' | 'session' | 'folder' => {
  if (worktree.kind === 'workspace') {
    return 'workspace';
  }
  return worktree.kind === 'mount' ? 'session' : 'folder';
};

export const lookTerminals = ({ state, handles, workspaceId }: Params) => {
  const all = workspaceId === null ? [] : dockTerminalsInState({ state, workspaceId });
  const frontId = frontTerminalOf({ state, workspaceId })?.tab.id ?? null;
  const rows = all.slice(0, MAX_ROWS).map(({ tab, worktree }) => {
    const wait = terminalWaitOf({ tab, fact: terminalFacts.of({ terminalId: tab.id }) });
    return {
      handle: handles.handleOf({ kind: 'terminalTab', value: tab.id }),
      name: state.terminalNames[tab.id] ?? tab.title,
      owner: tabOwnerOf({ worktree }),
      ...(worktree.sessionId === null
        ? {}
        : { session: handles.handleOf({ kind: 'session', value: worktree.sessionId }) }),
      folder: worktree.folder,
      isInFront: tab.id === frontId,
      shell: wait.state,
      isWaitingForInput:
        wait.state === 'unknown' ? null : wait.state === 'waiting' || wait.state === 'secret',
    };
  });
  return {
    count: all.length,
    terminals: rows,
    concluded: countNoun({ count: all.length, one: 'terminal tab' }),
  };
};
