import { useEffect, useMemo, useState } from 'react';
import type { ProviderId, Workflow, WorkflowId, WorkspaceId } from '@goodboy/types';
import { DrawerColumn, PaneShell } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { agentPlace, sessionPlace } from '../../../../store/slices/navigation/place';
import { useStudioDrawer } from '../../../../shared/hooks/useStudioDrawer';
import { NAMES } from '../../../../shared/utils/names';
import { PlaceMeaning } from '../../../../shared/components/PlaceMeaning';
import { openPlaceChapter } from '../../../settings/openPlaceChapter';
import { useWorkflowRunHistory } from '../../hooks/useWorkflowRunHistory';
import { WorkflowHistoryPane } from '../WorkflowHistoryPane';
import { primaryProjectRoot } from '../../../workspace/primaryProjectRoot';
import { WorkflowEditor } from '../WorkflowStudio/WorkflowEditor';
import { ImportPopover } from '../WorkflowStudio/ImportPopover';
import { SavedStepsList } from '../WorkflowStudio/SavedStepsList';
import { StudioHomeTabs } from '../WorkflowStudio/StudioHomeTabs';
import type { StudioHomeView } from '../../studioHomeView';
import { WorkflowList } from '../WorkflowStudio/WorkflowList';
import { LazyEveryRun } from '../EveryRun/LazyEveryRun';
import { useRemovedBuiltins } from '../../hooks/useRemovedBuiltins';
import { useSavedSteps } from '../../hooks/useSavedSteps';
import { isPresetWorkflow } from '../../isPresetWorkflow';
import { openNewSessionAs } from '../../../session/startKind/openNewSessionAs';
import { useWorkflowEditor } from './useWorkflowEditor';

type Props = { readonly workspaceId: WorkspaceId };

const HISTORY_PANE_LABEL = 'Runs';
const HISTORY_RESIZE_LABEL = 'Resize the runs panel';

export const WorkflowsPanel = ({ workspaceId }: Props) => {
  const templates = useAppStore(
    (state) => state.phaseTemplates[workspaceId] ?? (EMPTY_ARRAY as ReadonlyArray<Workflow>),
  );
  const providers = useAppStore((state) => state.providers);
  const workspaces = useAppStore((state) => state.workspaces);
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
  const savedSteps = useSavedSteps({ workspaceId });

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
  const workspaceName = workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? null;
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
  const history = useWorkflowRunHistory({ workspaceId });
  const [historyWorkflowId, setHistoryWorkflowId] = useState<WorkflowId | null>(null);
  const historyWorkflow = presets.find((preset) => preset.id === historyWorkflowId) ?? null;
  const showRuns = (workflow: Workflow) => {
    setHistoryWorkflowId(workflow.id);
    history.reload();
  };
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
        onOpenRun={(run) =>
          navigate({
            to:
              run.leadAgentId === null
                ? sessionPlace({
                    sessionId: run.sessionId,
                    lens: 'workflows',
                    target: { kind: 'run', runId: run.workflowRunId },
                  })
                : agentPlace({ sessionId: run.sessionId, agentId: run.leadAgentId }),
          })
        }
        onStartRun={() =>
          openNewSessionAs({
            startKind: 'workflow',
            startShape: 'preset',
            presetId: historyWorkflow.id,
          })
        }
      />
    );
  const isPaneHosted = useStudioDrawer({
    node: historyPane,
    ...(historyWorkflowId !== null && { drawerKey: historyWorkflowId }),
    onClose: () => setHistoryWorkflowId(null),
    ariaLabel: HISTORY_PANE_LABEL,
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

  const tabs = (
    <StudioHomeTabs
      value={view}
      workflowCount={presets.length}
      stepCount={savedSteps.builtin.length + savedSteps.workspace.length}
      onChange={setView}
    />
  );

  const list =
    view === 'steps' ? (
      <SavedStepsList workspaceId={workspaceId} connectedProviders={connectedProviders} />
    ) : view === 'every' ? (
      <LazyEveryRun workspaceId={workspaceId} />
    ) : (
      <WorkflowList
        workflows={presets}
        removedBuiltinIds={removedBuiltinIds}
        workspaceName={workspaceName}
        isRestoring={isRestoring}
        runs={history.load?.runs ?? null}
        isHistoryFailed={history.load?.status === 'failed'}
        renderImport={({ renderTrigger }) => (
          <ImportPopover
            workspaceId={workspaceId}
            takenNames={takenNames}
            {...(renderTrigger !== null && { renderTrigger })}
          />
        )}
        onOpen={editor.open}
        onShowRuns={showRuns}
        onNew={editor.openNew}
        onDuplicate={(workflow) => editor.duplicate({ source: workflow })}
        onRestore={restore}
      />
    );

  const main =
    editor.editing === null ? (
      <PaneShell
        page="workflows"
        scroll="body"
        title={NAMES.workflows}
        description={<PlaceMeaning place="workflows" onOpenGuide={openPlaceChapter} />}
        tabs={tabs}
      >
        {list}
      </PaneShell>
    ) : (
      <WorkflowEditor
        workspaceId={workspaceId}
        workingDir={workingDir}
        connectedProviders={connectedProviders}
        workflows={presets}
        editor={editor}
      />
    );

  if (isPaneHosted) {
    return main;
  }

  return (
    <DrawerColumn
      className="min-h-0 flex-1"
      main={main}
      drawer={historyPane}
      ariaLabel={HISTORY_PANE_LABEL}
      resizeLabel={HISTORY_RESIZE_LABEL}
    />
  );
};
