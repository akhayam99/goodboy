import type { TerminalTab } from '../../shared/types/terminal';
import type { TerminalGroup, TerminalWorktree } from './terminalWorktrees';

type Params = {
  readonly groups: ReadonlyArray<TerminalGroup>;
};

export type DockTerminal = {
  readonly tab: TerminalTab;
  readonly worktree: TerminalWorktree;
  readonly place: string;
};

export const dockTerminalsOf = ({ groups }: Params): ReadonlyArray<DockTerminal> =>
  groups
    .filter((group) => group.kind !== 'archived')
    .flatMap((group) =>
      group.worktrees.flatMap((worktree) =>
        worktree.tabs.map((tab) => ({ tab, worktree, place: group.title })),
      ),
    );
