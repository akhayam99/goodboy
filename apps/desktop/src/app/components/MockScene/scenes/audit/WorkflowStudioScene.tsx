import { useEffect, useState } from 'react';
import { normalizeAgentRole } from '@goodboy/core/roles';
import { WORKFLOW_LIBRARY } from '@goodboy/core/workflows';
import type { StepId, Workflow, WorkflowId } from '@goodboy/types';
import { WorkflowsTab } from '../../../WorkspacePage/WorkflowsTab';
import { useAppStore } from '../../../../../store';
import { FLOW_SESSION, NOW, OVERRIDES, SESSIONS, WORKSPACE_ID } from '../flow-audit/fixtures';
import { ShellFrame, seedShellChrome } from '../shellChrome';
import { seedFlowSession } from '../flow-audit/seeds';
import { sceneParam, sceneParamList } from './sceneParams';
import { useSceneClicks } from './useSceneClicks';
import { RULES_PROVIDERS, rulesProviderLimits } from './workflowRulesSeed';
import { EveryRunFrame } from './EveryRunFrame';
import { SETTINGS_WORKSPACE_ID } from './settingsSeed';

const noop = () => undefined;

const IS_EMPTY = sceneParam({ key: 'v' }) === 'empty';
const OPEN_LABELS = sceneParamList({ key: 'open', separator: ',' });
const IS_CONFIRM_ERROR = sceneParam({ key: 'state' }) === 'confirm-error';
const SCENE = sceneParam({ key: 'scene' });
const isShellScene = (): boolean => sceneParam({ key: 'shell' }) === '1';
const IS_RULES = sceneParam({ key: 'view' }) === 'rules' || SCENE === 'rules-no-limits';
const HAS_LIMITS = SCENE !== 'rules-no-limits';

const editedBuiltin = (): Workflow | null => {
  const entry = WORKFLOW_LIBRARY[0];
  if (entry === undefined) {
    return null;
  }
  const id = `wf_seed_${entry.slug}_${WORKSPACE_ID}` as WorkflowId;
  return {
    id,
    workspaceId: WORKSPACE_ID,
    name: `${entry.name} ledger-core`,
    description: entry.description,
    origin: 'library',
    isPreset: true,
    steps: entry.steps.map((step, ordinal) => ({
      id: `step_seed_${entry.slug}_${ordinal}_${WORKSPACE_ID}` as StepId,
      workflowId: id,
      role: normalizeAgentRole({ role: step.role }),
      ordinal,
      name: step.name,
      promptPrefix: step.promptPrefix,
      expectedOutput: step.expectedOutput,
    })),
    createdAt: NOW,
    updatedAt: NOW,
  };
};

const seedRules = (): void => {
  useAppStore.setState({
    providers: RULES_PROVIDERS,
    refreshProviders: async () => undefined,
    providerLimits: HAS_LIMITS ? rulesProviderLimits() : {},
    workspaceOverrides: {
      [SETTINGS_WORKSPACE_ID]: {
        ...OVERRIDES,
        providerPool: [
          { id: 'anthropic', state: 'on' },
          { id: 'codex', state: 'on' },
          { id: 'cursor', state: 'backup' },
          { id: 'gemini', state: 'off' },
        ],
      },
    },
    patchWorkspaceOverrides: async ({ workspaceId, patch }) => {
      useAppStore.setState((state) => {
        const current = state.workspaceOverrides[workspaceId];
        return current === undefined
          ? {}
          : {
              workspaceOverrides: {
                ...state.workspaceOverrides,
                [workspaceId]: { ...current, ...patch },
              },
            };
      });
    },
  });
};

const seedStudio = (): void => {
  if (!IS_RULES) {
    seedFlowSession();
  }
  useAppStore.setState({
    loadPhaseTemplates: async () => undefined,
    loadStepLibrary: async () => undefined,
    savePhaseTemplate: async (args) => {
      const kept = (useAppStore.getState().phaseTemplates[WORKSPACE_ID] ?? []).find(
        (workflow) => workflow.id === args.id,
      );
      if (kept === undefined) {
        throw new Error('This mock keeps the workflows it opened with.');
      }
      return kept;
    },
  });
  if (IS_CONFIRM_ERROR) {
    const workflow = editedBuiltin();
    useAppStore.setState({
      phaseTemplates: workflow === null ? {} : { [WORKSPACE_ID]: [workflow] },
      resetWorkflows: async () => {
        throw new Error('Refactor is running in Northwind checkout. Restore it when the run ends.');
      },
    });
    return;
  }
  if (!IS_EMPTY) {
    return;
  }
  useAppStore.setState({
    phaseTemplates: { [WORKSPACE_ID]: [] },
    stepLibrary: { [WORKSPACE_ID]: [] },
  });
};

export const WorkflowStudioScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedStudio();
    if (isShellScene()) {
      seedShellChrome({
        session: FLOW_SESSION,
        siblings: SESSIONS.filter((session) => session.id !== FLOW_SESSION.id),
        branches: {},
        telemetryAt: NOW,
        lens: null,
      });
    }
    setIsReady(true);
  }, []);

  useSceneClicks({
    isReady,
    labels: IS_CONFIRM_ERROR ? ['Restore built-in workflows', 'Restore 1'] : OPEN_LABELS,
    selector: '[data-studio-overlay] button',
    match: 'contains',
    intervalMs: 200,
  });

  if (!isReady) {
    return null;
  }

  if (IS_RULES) {
    return <EveryRunFrame seed={seedRules} />;
  }

  if (isShellScene()) {
    return (
      <ShellFrame
        session={FLOW_SESSION}
        hasOwnFrame
        main={<WorkflowsTab workspaceId={WORKSPACE_ID} section={null} requestClose={noop} />}
      />
    );
  }

  return <WorkflowsTab workspaceId={WORKSPACE_ID} section={null} requestClose={noop} />;
};
