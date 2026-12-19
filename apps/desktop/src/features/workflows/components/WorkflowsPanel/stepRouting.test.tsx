// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listRemovedSeededWorkflowIds: async () => [],
  }),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

const library = vi.hoisted(() => ({
  defs: [] as ReadonlyArray<StepDef>,
  upserts: [] as ReadonlyArray<StepDefUpsertArgs>,
}));

vi.mock('../../workflows', async () => ({
  ...(await import('../../../../store/storyHarness')).workflowsModuleMock(),
  invokeStepDefList: async () => library.defs,
  invokeStepDefUpsert: async (args: StepDefUpsertArgs): Promise<StepDef> => {
    library.upserts = [...library.upserts, args];
    return {
      ...args,
      id: args.id ?? ('lib-new' as StepDefId),
      createdAt: NOW,
      updatedAt: NOW,
    };
  },
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PROVIDER_CAPABILITIES } from '@goodboy/core/providers';
import type {
  IsoDateTime,
  ProviderId,
  StepDef,
  StepDefId,
  StepId,
  Workflow,
  WorkflowId,
} from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import type { AppStore } from '../../../../store/store';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import type { StepDefUpsertArgs, WorkflowUpsertArgs } from '../../workflows';
import { WorkflowsPanel } from './index';

const FRAME = {
  title: 'Harborline',
  tabs: null,
  guide: null,
  workspaceName: 'Harborline',
  onOpenWorkspace: () => undefined,
};

const NOW = '2026-10-01T10:00:00.000Z' as IsoDateTime;
const WORKSPACE = aWorkspace();
const WORKFLOW_NAME = 'Harborline release check';
const STEP_NAME = 'Check ledger-core';
const SAVED_STEP_NAME = 'Dry run replay';

let useAppStore: StoryStore;
let persisted: ReadonlyArray<Workflow> = [];

const connected = (id: ProviderId): AppStore['providers'][number] => ({
  id,
  binary: id,
  capabilities: PROVIDER_CAPABILITIES[id],
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

const persist = (args: WorkflowUpsertArgs): Workflow => {
  const id = args.id ?? ('workflow-new' as WorkflowId);
  const workflow: Workflow = {
    ...args,
    id,
    steps: args.steps.map((step, index) => ({
      ...step,
      id: step.id ?? (`step-${index}` as StepId),
      workflowId: id,
      createdAt: NOW,
      updatedAt: NOW,
    })),
    createdAt: NOW,
    updatedAt: NOW,
  };
  persisted = [workflow];
  return workflow;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  persisted = [];
  library.defs = [];
  library.upserts = [];
  storySpies.invokeWorkflowList.mockImplementation(async () => persisted);
  storySpies.invokeWorkflowUpsert.mockImplementation(async (args) => persist(args));
  useAppStore.setState({
    workspaces: [WORKSPACE],
    providers: [connected('anthropic'), connected('codex'), connected('cursor')],
  });
});

afterEach(cleanup);

const renderPanel = () =>
  render(
    <ToastProvider>
      <WorkflowsPanel workspaceId={WORKSPACE.id} frame={FRAME} />
    </ToastProvider>,
  );

const pickTab = (name: string) => {
  fireEvent.click(screen.getByRole('tab', { name }));
};

const isSelected = (name: string): boolean =>
  screen.getByRole('tab', { name }).getAttribute('aria-selected') === 'true';

const startPreset = () => {
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: /new workflow/i }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name' }), {
    target: { value: WORKFLOW_NAME },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
  fireEvent.click(screen.getByRole('option', { name: /Blank step/ }));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: STEP_NAME } });
};

const createWorkflow = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Create workflow' }));
};

type StoredStep = {
  readonly size?: string;
  readonly effort?: string;
};

const expectSavedStep = async (expected: StoredStep) => {
  await waitFor(() => expect(persisted[0]?.steps[0]).toMatchObject(expected), { timeout: 3_000 });
};

const reopenStep = async () => {
  await waitFor(
    () =>
      expect(screen.getAllByRole('status').map((element) => element.textContent)).toContain(
        'Saved',
      ),
    { timeout: 3_000 },
  );
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole('button', {
      name: 'Workflows',
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: `Open ${WORKFLOW_NAME}` }));
  fireEvent.click(screen.getByRole('button', { name: `Step 1: ${STEP_NAME}` }));
};

describe('weight picked on a step in the Workflows studio', () => {
  it('keeps Heavy and High, never a provider or a model, and after reopening', async () => {
    startPreset();
    pickTab('Heavy');
    pickTab('High');
    createWorkflow();

    await expectSavedStep({ size: 'large', effort: 'high' });
    expect(persisted[0]?.steps[0]).not.toHaveProperty('providerOverride');
    expect(persisted[0]?.steps[0]).not.toHaveProperty('modelOverride');

    await reopenStep();
    expect(isSelected('Heavy')).toBe(true);
    expect(isSelected('High')).toBe(true);
  });

  it('follows the role when no weight is picked', async () => {
    startPreset();
    expect(isSelected('Follows role')).toBe(true);
    createWorkflow();

    await waitFor(() => expect(persisted).toHaveLength(1), { timeout: 3_000 });
    expect(persisted[0]?.steps[0]?.size ?? null).toBeNull();
    expect(persisted[0]?.steps[0]?.effort ?? null).toBeNull();
  });

  it('moves a step from Heavy to Light and back to the role', async () => {
    startPreset();
    pickTab('Heavy');
    createWorkflow();
    await expectSavedStep({ size: 'large' });

    pickTab('Light');
    await expectSavedStep({ size: 'small' });

    pickTab('Follows role');
    await waitFor(() => expect(persisted[0]?.steps[0]?.size ?? null).toBeNull(), {
      timeout: 3_000,
    });
  });

  it('lists no provider and no model to pin', () => {
    startPreset();

    expect(screen.queryByRole('tab', { name: 'Pin a model' })).toBeNull();
    expect(screen.queryByRole('group', { name: /Routing for/ })).toBeNull();
  });
});

describe('effort picked on a saved step in the Workflows studio', () => {
  it('keeps the effort and offers no weight on a saved step', async () => {
    library.defs = [
      {
        id: 'lib-replay' as StepDefId,
        workspaceId: WORKSPACE.id,
        role: 'tester',
        name: SAVED_STEP_NAME,
        promptPrefix: 'Replay settled batches with the dry run flag on.',
        baseStepId: 'seed_tester' as StepDefId,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Open saved steps' }));
    fireEvent.click(await screen.findByRole('button', { name: `Open ${SAVED_STEP_NAME}` }));
    expect(screen.queryByRole('tab', { name: 'Heavy' })).toBeNull();
    pickTab('High');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => expect(library.upserts).toHaveLength(1));
    expect(library.upserts[0]).toMatchObject({ effortDefault: 'high' });
    expect(library.upserts[0]).not.toHaveProperty('providerDefault');
    expect(library.upserts[0]).not.toHaveProperty('modelDefault');
  });
});
