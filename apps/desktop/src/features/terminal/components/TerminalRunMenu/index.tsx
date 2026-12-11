import { useEffect, useState } from 'react';
import { Play } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  Button,
  ICON_SIZE,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
} from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { stopScriptRun } from '../../../scripts/stopScriptRun';
import type { RunMenuRow } from '../../runMenuGroupsOf';
import { RUN_MENU_EVENT, consumeRunMenuRequest } from '../../runMenuRequest';
import { showTerminalTab } from '../../showTerminalTab';
import { startScriptRun } from '../../startScriptRun';
import { stopTerminalRun } from '../../stopTerminalRun';
import { RunMenuPanel } from './RunMenuPanel';
import { SaveCommand } from './SaveCommand';
import { useRunMenuGroups } from './useRunMenuGroups';

type RowParams = {
  readonly row: RunMenuRow;
};

type Props = {
  readonly sessionId: SessionId;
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
  const [isSaving, setIsSaving] = useState(false);
  const projects = useAppStore((state) => state.projects);
  const toggleScriptPin = useAppStore((state) => state.toggleScriptPin);
  const reportError = useAppStore((state) => state.reportError);
  const { group, groups, isReading } = useRunMenuGroups({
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
    if (consumeRunMenuRequest()) {
      dispatchWindowEvent({ name: RUN_MENU_EVENT });
    }
  }, []);

  useEffect(() => {
    if (!dropdown.open) {
      setQuery('');
      setIsSaving(false);
    }
  }, [dropdown.open]);

  const run = ({ row }: RowParams): void => {
    if (group === undefined) {
      return;
    }
    startScriptRun({
      state: useAppStore.getState(),
      sessionId,
      cwd: worktreePath,
      script: row.script,
      mountId: group.mountId,
      projectName,
    });
  };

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
    void stopScriptRun({ sessionId, scriptKey: row.script.key });
  };

  const pin = ({ row }: RowParams): void => {
    if (group === undefined) {
      return;
    }
    toggleScriptPin({ projectId: group.projectId, pinId: row.pinId }).catch((error: unknown) =>
      reportError({ recovery: CHECK_STATE, title: "Couldn't change the pin", error, sessionId }),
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
      {isSaving && project !== undefined ? (
        <div className="p-default">
          <SaveCommand
            workspaceId={workspaceId}
            project={project}
            onSaved={() => setIsSaving(false)}
            onCancel={() => setIsSaving(false)}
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
          canRunAll={query.trim() === '' && services.length > 1}
          onQueryChange={setQuery}
          onActivate={activate}
          onRun={({ row }) => {
            run({ row });
            dropdown.close();
          }}
          onStop={stop}
          onPin={pin}
          onRunAll={runAll}
          onSave={() => setIsSaving(true)}
        />
      )}
    </AnchoredPopover>
  );
};
