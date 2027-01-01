import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ProviderId, Workflow, WorkflowId, WorkspaceId } from '@goodboy/types';
import { DrawerColumn, PaneShell } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { historyRunPlaceOf } from '../../historyRunLinkOf';
import { useStudioDrawer } from '../../../../shared/hooks/useStudioDrawer';
import { useWorkflowRunHistory } from '../../hooks/useWorkflowRunHistory';
import { WorkflowHistoryPane } from '../WorkflowHistoryPane';
import { primaryProjectRoot } from '../../../workspace/primaryProjectRoot';
import { WorkflowEditor } from '../WorkflowStudio/WorkflowEditor';
import { ImportPopover } from '../WorkflowStudio/ImportPopover';
import { SavedStepsBand } from '../WorkflowStudio/SavedStepsBand';
import { SavedStepsPage } from '../WorkflowStudio/SavedStepsPage';
import type { StudioHomeView } from '../../studioHomeView';
import { WorkflowList } from '../WorkflowStudio/WorkflowList';
import { WorkflowListActions } from '../WorkflowStudio/WorkflowList/WorkflowListActions';
import { useRemovedBuiltins } from '../../hooks/useRemovedBuiltins';
import { deleteWorkflowWithUndo } from '../../deleteWorkflowWithUndo';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { isPresetWorkflow } from '../../isPresetWorkflow';
import { openNewSessionAs } from '../../../session/startKind/openNewSessionAs';
import { useWorkflowEditor } from './useWorkflowEditor';

export type WorkflowsFrame = {
  readonly title: ReactNode;
  readonly tabs: ReactNode;
  readonly guide: ReactNode;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly frame: WorkflowsFrame;
};

const HISTORY_PANE_LABEL = 'Runs';
const HISTORY_RESIZE_LABEL = 'Resize runs';

type WorkflowParams = {
  readonly workflow: Workflow;
};

export const WorkflowsPanel = ({ workspaceId, frame }: Props) => {
  const templates = useAppStore(
    (state) => state.phaseTemplates[workspaceId] ?? (EMPTY_ARRAY as ReadonlyArray<Workflow>),
  );
  const providers = useAppStore((state) => state.providers);
  const workingDir = useAppStore((state) =>
    primaryProjectRoot({ projects: state.projects, workspaceId }),
  );
  const loadPhaseTemplates = useAppStore((state) => state.loadPhaseTemplates);
  const loadStepLibrary = useAppStore((state) => state.loadStepLibrary);
  const resetWorkflows = useAppStore((state) => state.resetWorkflows);
  const [isRestoring, setIsRestoring] = useState(false);
  const requestedView = useAppStore((state) => state.workflowStudioView);
  const setWorkflowStudioView = useAppStore((state) => state.setWorkflowStudioView);
  const [view, setView] = useState<StudioHomeView>(requestedView);

  const connectedProviders = useMemo<ReadonlyArray<ProviderId>>(
    () =>
      providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    [providers],
  );
  const presets = useMemo(() => templates.filter(isPresetWorkflow), [templates]);
  const takenNames = useMemo<ReadonlySet<string>>(
    () =>
      new Set(
        templates.filter((template) => template.deletedAt == null).map((template) => template.name),
      ),
    [templates],
  );
  const editor = useWorkflowEditor({ workspaceId, presets, workingDir });
  const focusedWorkflowId = useAppStore((state) => state.workflowStudioFocus);
  const setWorkflowStudioFocus = useAppStore((state) => state.setWorkflowStudioFocus);
  const openEditor = editor.open;

  useEffect(() => {
    const focused = templates.find((template) => template.id === focusedWorkflowId);
    if (focused === undefined) {
      return;
    }
    setWorkflowStudioFocus({ workflowId: null });
    openEditor(focused);
  }, [focusedWorkflowId, templates, openEditor, setWorkflowStudioFocus]);

  useEffect(() => () => setWorkflowStudioFocus({ workflowId: null }), [setWorkflowStudioFocus]);
  useEffect(() => {
    if (requestedView === 'workflows') {
      return;
    }
    setView(requestedView);
    setWorkflowStudioView('workflows');
  }, [requestedView, setWorkflowStudioView]);
  const removedBuiltinIds = useRemovedBuiltins({ workspaceId, workflows: templates });

  useEffect(() => {
    void loadPhaseTemplates(workspaceId);
    void loadStepLibrary(workspaceId);
  }, [loadPhaseTemplates, loadStepLibrary, workspaceId]);

  const navigate = useAppStore((state) => state.navigate);
  const deleteWorkflow = useAppStore((state) => state.deleteWorkflow);
  const restoreWorkflowSnapshot = useAppStore((state) => state.restoreWorkflowSnapshot);
  const showToast = useShowToast();
  const history = useWorkflowRunHistory({ workspaceId });
  const [historyWorkflowId, setHistoryWorkflowId] = useState<WorkflowId | null>(null);
  const historyWorkflow = presets.find((preset) => preset.id === historyWorkflowId) ?? null;
  const showRuns = (workflow: Workflow) => {
    setHistoryWorkflowId(workflow.id);
    history.reload();
  };
  const startRunOf = ({ workflow }: WorkflowParams) =>
    openNewSessionAs({ startKind: 'workflow', startShape: 'preset', presetId: workflow.id });
  const editedWorkflow = presets.find((preset) => preset.id === editor.editingId) ?? null;
  const startEditedRun = () => {
    if (editedWorkflow !== null) {
      startRunOf({ workflow: editedWorkflow });
    }
  };
  const deletePreset = ({ workflow }: WorkflowParams): Promise<void> =>
    deleteWorkflowWithUndo({
      workflow,
      workspaceId,
      showToast,
      deleteWorkflow,
      restoreWorkflowSnapshot,
    });
  const historyPane =
    historyWorkflow === null ? null : (
      <WorkflowHistoryPane
        workflow={historyWorkflow}
        load={history.load}
        onRetry={history.reload}
        onClose={() => setHistoryWorkflowId(null)}
        onOpenWorkflow={() => {
          setHistoryWorkflowId(null);
          openEditor(historyWorkflow);
        }}
        onOpenRun={(run) => navigate({ to: historyRunPlaceOf({ run }) })}
        onStartRun={() => startRunOf({ workflow: historyWorkflow })}
      />
    );
  const historyPaneLabel =
    historyWorkflow === null ? HISTORY_PANE_LABEL : `Runs of ${historyWorkflow.name}`;
  const isPaneHosted = useStudioDrawer({
    node: historyPane,
    ...(historyWorkflowId !== null && { drawerKey: historyWorkflowId }),
    onClose: () => setHistoryWorkflowId(null),
    ariaLabel: historyPaneLabel,
    resizeLabel: HISTORY_RESIZE_LABEL,
  });

  const restore = async (slugs: ReadonlyArray<string>) => {
    setIsRestoring(true);
    try {
      await resetWorkflows({ workspaceId, slugs });
    } finally {
      setIsRestoring(false);
    }
  };

  const openList = () => {
    editor.close();
    setView('workflows');
  };

  const actions = (
    <div className="flex min-w-0 items-center gap-tight">
      <WorkflowListActions
        workflows={presets}
        removedBuiltinIds={removedBuiltinIds}
        isRestoring={isRestoring}
        renderImport={({ renderTrigger }) => (
          <ImportPopover
            workspaceId={workspaceId}
            takenNames={takenNames}
            {...(renderTrigger !== null && { renderTrigger })}
          />
        )}
        onNew={editor.openNew}
        onRestore={restore}
      />
    </div>
  );

  const listPage = (
    <PaneShell
      page="workflows"
      scroll="body"
      title={frame.title}
      actions={actions}
      guide={frame.guide}
      tabs={frame.tabs}
    >
      <div className="flex min-w-0 flex-col gap-section">
        <WorkflowList
          workflows={presets}
          removedBuiltinIds={removedBuiltinIds}
          isRestoring={isRestoring}
          runs={history.load?.runs ?? null}
          isHistoryFailed={history.load?.status === 'failed'}
          onOpen={editor.open}
          onShowRuns={showRuns}
          onStart={(workflow) => startRunOf({ workflow })}
          onDuplicate={(workflow) => editor.duplicate({ source: workflow })}
          onDelete={(workflow) => deletePreset({ workflow })}
          onRestore={restore}
        />
        <SavedStepsBand workspaceId={workspaceId} onOpen={() => setView('steps')} />
      </div>
    </PaneShell>
  );

  const main =
    editor.editing !== null ? (
      <WorkflowEditor
        workspaceId={workspaceId}
        workingDir={workingDir}
        connectedProviders={connectedProviders}
        workflows={presets}
        editor={editor}
        onStartRun={startEditedRun}
      />
    ) : view === 'steps' ? (
      <SavedStepsPage
        workspaceId={workspaceId}
        connectedProviders={connectedProviders}
        onOpenList={openList}
      />
    ) : (
      listPage
    );

  if (isPaneHosted) {
    return main;
  }

  return (
    <DrawerColumn
      className="min-h-0 flex-1"
      main={main}
      drawer={historyPane}
      ariaLabel={historyPaneLabel}
      resizeLabel={HISTORY_RESIZE_LABEL}
    />
  );
};
