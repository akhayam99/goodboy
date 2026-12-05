import type { DockTerminal } from './dockTerminalsOf';
import { formatSpan } from '../../shared/utils/time/formatSpan';

type Params = {
  readonly terminal: DockTerminal;
  readonly command: string | null;
  readonly now: number;
};

export type TerminalCardRow = {
  readonly label: string;
  readonly value: string;
  readonly isMono: boolean;
};

export const terminalTabCardRowsOf = ({
  terminal,
  command,
  now,
}: Params): ReadonlyArray<TerminalCardRow> => {
  const { tab, worktree, place } = terminal;
  const folder = worktree.path ?? worktree.folder;
  const uptime = formatSpan({ from: tab.createdAt, to: now });
  const rows: ReadonlyArray<TerminalCardRow | null> = [
    { label: 'Runs', value: command ?? 'Shell, nothing running', isMono: command !== null },
    folder === null ? null : { label: 'Folder', value: folder, isMono: true },
    worktree.branch === null ? null : { label: 'Branch', value: worktree.branch, isMono: true },
    { label: 'Session', value: place, isMono: false },
    uptime === '' ? null : { label: 'Up', value: uptime, isMono: false },
  ];
  return rows.filter((row): row is TerminalCardRow => row !== null);
};
