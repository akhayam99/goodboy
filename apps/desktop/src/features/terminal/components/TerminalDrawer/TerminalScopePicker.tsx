import { Listbox, StatusDot, type ListboxOption } from '@goodboy/ui';
import type { ElsewhereShell } from '../../elsewhereShellsOf';
import type { TerminalTarget } from '../../terminalTargets';
import type { TerminalWorktree } from '../../terminalWorktrees';
import { scopeNamesOf } from './scopeNamesOf';
import { scopeLabelOf } from './terminalScope';

const SESSION_FOLDER_KEY = 'session-folder';

const ELSEWHERE_GROUP = 'Elsewhere';

type Props = {
  readonly worktree: TerminalWorktree;
  readonly targets: ReadonlyArray<TerminalTarget>;
  readonly isShellBranchless: boolean;
  readonly canPickSessionFolder: boolean;
  readonly busyPaths: ReadonlySet<string>;
  readonly elsewhere: ReadonlyArray<ElsewhereShell>;
  readonly elsewhereNote: string | null;
  readonly onPickTarget: (target: TerminalTarget) => void;
  readonly onPickSessionFolder: () => void;
  readonly onPickElsewhere: (shell: ElsewhereShell) => void;
};

const runningDot = <StatusDot tone="info" size="sm" ariaLabel="A shell here runs a process" />;

export const TerminalScopePicker = ({
  worktree,
  targets,
  isShellBranchless,
  canPickSessionFolder,
  busyPaths,
  elsewhere,
  elsewhereNote,
  onPickTarget,
  onPickSessionFolder,
  onPickElsewhere,
}: Props) => {
  const label = scopeLabelOf({ worktree, isBranchless: isShellBranchless });
  const names = scopeNamesOf({ label });
  const options: ReadonlyArray<ListboxOption<string>> = [
    ...targets.map((target) => ({
      value: target.key,
      label: target.label,
      ...(target.group !== undefined && { group: target.group, keywords: target.group }),
      ...(busyPaths.has(target.path) && { leading: runningDot }),
    })),
    ...(canPickSessionFolder ? [{ value: SESSION_FOLDER_KEY, label: 'Session folder' }] : []),
    ...elsewhere.map((shell) => ({
      value: shell.key,
      label: shell.label,
      group: ELSEWHERE_GROUP,
    })),
  ];
  const isOnSessionFolder = canPickSessionFolder && isShellBranchless && worktree.kind === 'path';
  const current = isOnSessionFolder
    ? SESSION_FOLDER_KEY
    : (targets.find((target) => target.path === worktree.path)?.key ?? null);

  return (
    <Listbox<string>
      options={options}
      value={current}
      trigger="quiet"
      size="sm"
      ariaLabel="Terminal folder"
      searchable
      triggerTooltip={names.full}
      valueLabel={
        <span className="flex min-w-0 items-center gap-1 text-ui">
          <span className={label.isMono ? 'min-w-0 truncate font-mono' : 'min-w-0 truncate'}>
            {names.compact}
          </span>
          {elsewhereNote === null ? null : (
            <StatusDot tone="info" size="sm" ariaLabel={elsewhereNote} />
          )}
        </span>
      }
      align="start"
      anchorClassName="min-w-0 max-w-[26cqw]"
      popupWidth="content"
      onChange={(key) => {
        if (key === SESSION_FOLDER_KEY) {
          onPickSessionFolder();
          return;
        }
        const shell = elsewhere.find((candidate) => candidate.key === key);
        if (shell !== undefined) {
          onPickElsewhere(shell);
          return;
        }
        const target = targets.find((candidate) => candidate.key === key);
        if (target !== undefined) {
          onPickTarget(target);
        }
      }}
    />
  );
};
