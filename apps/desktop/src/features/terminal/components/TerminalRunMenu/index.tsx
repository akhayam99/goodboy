import { useEffect, useState } from 'react';
import { Play } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  Button,
  ICON_SIZE,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  formatError,
  useDropdown,
} from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { MouseEvent } from 'react';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';
import { useToast } from '../../../../shared/components/Toast';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { openWebLink } from '../../../browser/openWebLink';
import { stopScriptRun } from '../../../scripts/stopScriptRun';
import type { RunMenuRow } from '../../runMenuGroupsOf';
import { RUN_MENU_EVENT, consumeRunMenuRequest, registerRunMenu } from '../../runMenuRequest';
import { showTerminalTab } from '../../showTerminalTab';
import { startScriptRun } from '../../startScriptRun';
import { startWorkspaceScriptRun } from '../../startWorkspaceScriptRun';
import { stopTerminalRun } from '../../stopTerminalRun';
import { RunMenuPanel } from './RunMenuPanel';
import { SaveCommand, type CommandDraft } from './SaveCommand';
import { useRunMenuGroups } from './useRunMenuGroups';

type RowParams = {
  readonly row: RunMenuRow;
};

type ScriptParams = {
  readonly script: RunMenuRow['script'];
};

type PortParams = RowParams & {
  readonly event: MouseEvent<HTMLElement>;
};

type Props = {
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId;
  readonly worktreePath: string;
  readonly projectName: string;
};

export const TerminalRunMenu = ({ sessionId, workspaceId, worktreePath, projectName }: Props) => {
  const dropdown = useDropdown({
    expectedHeight: 440,
    expectedWidth: POPOVER_WIDTH_PX.wide,
    width: POPOVER_WIDTH_CLASS.wide,
    openEvent: RUN_MENU_EVENT,
  });
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CommandDraft | null>(null);
  const deleteScript = useAppStore((state) => state.deleteScript);
  const { showToast } = useToast();
  const projects = useAppStore((state) => state.projects);
  const toggleScriptPin = useAppStore((state) => state.toggleScriptPin);
  const dismissEndedScripts = useAppStore((state) => state.dismissEndedScripts);
  const reportError = useAppStore((state) => state.reportError);
  const { group, groups, endedServices, isAvailable, isReading } = useRunMenuGroups({
    sessionId,
    workspaceId,
    worktreePath,
    query,
    isOpen: dropdown.open,
  });
  const rows = groups.flatMap((candidate) => candidate.rows);
  const project = projectById(projects, group?.projectId);
  const services = rows.filter(
    (row) => row.isService && (row.isPinned || row.script.kind === 'saved'),
  );

  useEffect(() => {
    const unregister = registerRunMenu({ sessionId, worktreePath });
    if (consumeRunMenuRequest({ sessionId, worktreePath })) {
      dispatchWindowEvent({ name: RUN_MENU_EVENT });
    }
    return unregister;
  }, [sessionId, worktreePath]);

  useEffect(() => {
    if (!dropdown.open) {
      setQuery('');
      setEditing(null);
    }
  }, [dropdown.open]);

  const runScript = ({ script }: ScriptParams): void => {
    if (group === undefined) {
      return;
    }
    if (sessionId === null) {
      startWorkspaceScriptRun({
        state: useAppStore.getState(),
        workspaceId,
        cwd: worktreePath,
        script,
      });
      return;
    }
    startScriptRun({
      state: useAppStore.getState(),
      sessionId,
      cwd: worktreePath,
      script,
      mountId: group.mountId,
      projectName,
    });
  };

  const run = ({ row }: RowParams): void => runScript({ script: row.script });

  const activate = ({ row }: RowParams): void => {
    if (row.terminalId === null) {
      if (row.lastRun?.glyph !== 'running') {
        run({ row });
        dropdown.close();
      }
      return;
    }
    const tab = Object.values(useAppStore.getState().terminalTabs)
      .flat()
      .find((candidate) => candidate.id === row.terminalId);
    if (tab !== undefined) {
      showTerminalTab({ tab });
    }
    dropdown.close();
  };

  const stop = ({ row }: RowParams): void => {
    if (row.terminalId !== null) {
      void stopTerminalRun({ terminalId: row.terminalId });
      return;
    }
    if (sessionId === null) {
      return;
    }
    void stopScriptRun({ sessionId, scriptKey: row.script.key });
  };

  const pin = ({ row }: RowParams): void => {
    if (group === undefined) {
      return;
    }
    toggleScriptPin({ projectId: group.projectId, pinId: row.pinId }).catch((error: unknown) =>
      reportError({
        recovery: CHECK_STATE,
        title: "Couldn't change the pin",
        error,
        ...(sessionId === null ? {} : { sessionId }),
      }),
    );
  };

  const edit = ({ row }: RowParams): void => {
    const { savedId, name, body } = row.script;
    if (savedId !== null) {
      setEditing({ id: savedId, name, body });
    }
  };

  const remove = ({ row }: RowParams): void => {
    const { savedId, name } = row.script;
    if (savedId === null) {
      return;
    }
    deleteScript(savedId, workspaceId).catch((failure: unknown) =>
      showToast({
        kind: 'warning',
        title: `Couldn't delete ${name}`,
        message: `${formatError(failure)} The command is still saved.`,
        persist: true,
        action: { label: 'Retry', onClick: () => remove({ row }) },
      }),
    );
  };

  const runAll = (): void => {
    for (const row of services) {
      if (row.lastRun?.glyph !== 'running') {
        run({ row });
      }
    }
    dropdown.close();
  };

  const dismissEnded = (): void => {
    if (sessionId !== null) {
      dismissEndedScripts({ sessionId });
    }
  };

  const startEnded = (): void => {
    for (const ended of endedServices) {
      runScript({ script: ended.script });
    }
    dismissEnded();
    dropdown.close();
  };

  const openPort = ({ row, event }: PortParams): void => {
    const url = row.url ?? (row.port === null ? null : `http://localhost:${row.port}`);
    if (url !== null) {
      void openWebLink({ sessionId, url, event });
    }
  };

  if (!isAvailable) {
    return null;
  }

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Run a script"
      className="flex flex-col"
      anchorClassName="inline-flex shrink-0"
      trigger={
        <Button
          variant="ghost"
          size="xs"
          aria-label="Run a script"
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        >
          <Play size={ICON_SIZE.row} aria-hidden />
          Run
        </Button>
      }
    >
      {editing !== null && project !== undefined ? (
        <div className="p-default">
          <SaveCommand
            workspaceId={workspaceId}
            project={project}
            draft={editing}
            onSaved={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : (
        <RunMenuPanel
          scopeProject={group === undefined ? projectName : group.projectName}
          scopeBranch={group?.branch ?? null}
          groups={groups}
          isReading={isReading}
          query={query}
          runningCount={rows.filter((row) => row.lastRun?.glyph === 'running').length}
          canRunAll={sessionId !== null && query.trim() === '' && services.length > 1}
          onQueryChange={setQuery}
          onActivate={activate}
          onRun={({ row }) => {
            run({ row });
            dropdown.close();
          }}
          onStop={stop}
          onPin={pin}
          onEdit={edit}
          onDelete={remove}
          endedCount={endedServices.length}
          onStartEnded={startEnded}
          onDismissEnded={dismissEnded}
          onOpenPort={openPort}
          onRunAll={runAll}
          onSave={() => setEditing({ id: null, name: '', body: '' })}
        />
      )}
    </AnchoredPopover>
  );
};
