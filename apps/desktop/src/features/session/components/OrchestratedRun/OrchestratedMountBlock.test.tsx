// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AgentId, MountId, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { brandedId } from '../../../history/testing/brandedId';
import type { MountBlockedStep } from '../../../../store/slices/workflows/runMount/selectMountBlockedStep';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { OrchestratedMountBlock } from './OrchestratedMountBlock';

const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger' });
const AGENT_ID = brandedId<AgentId>({ value: 'agent-step-3' });
const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER_ID = brandedId<ProjectId>({ value: 'project-ledger-core' });
const PAYMENTS_ID = brandedId<ProjectId>({ value: 'project-payments-api' });
const PINNED_MOUNT = brandedId<MountId>({ value: 'mount-pinned' });
const OTHER_MOUNT = brandedId<MountId>({ value: 'mount-other' });
const NEW_MOUNT = brandedId<MountId>({ value: 'mount-payments-api' });

const PINNED_BRANCH = 'hl/fix-duplicate-credit';
const OTHER_BRANCH = 'hl/ledger-export';

const REATTACH_BLOCK: MountBlockedStep = {
  agentId: AGENT_ID,
  stepNumber: 3,
  mountId: PINNED_MOUNT,
  branch: PINNED_BRANCH,
  isReattachable: true,
  suggested: { mountId: OTHER_MOUNT, branch: OTHER_BRANCH },
  choices: [{ mountId: OTHER_MOUNT, branch: OTHER_BRANCH }],
};

const GONE_BLOCK: MountBlockedStep = {
  agentId: AGENT_ID,
  stepNumber: 3,
  mountId: PINNED_MOUNT,
  branch: PINNED_BRANCH,
  isReattachable: false,
  suggested: null,
  choices: [],
};

type AppState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    projects: [
      aProject({ id: LEDGER_ID, name: 'ledger-core', workspaceId: WORKSPACE_ID }),
      aProject({ id: PAYMENTS_ID, name: 'payments-api', workspaceId: WORKSPACE_ID }),
    ],
    sessionProjectMounts: {},
  });
});

afterEach(cleanup);

type ShowParams = {
  readonly block: MountBlockedStep;
};

const show = ({ block }: ShowParams) => {
  render(<OrchestratedMountBlock sessionId={SESSION_ID} block={block} />);
};

const blockNode = (): HTMLElement => {
  const node = document.querySelector<HTMLElement>('[data-mount-blocked-step]');
  if (node === null) {
    throw new Error('no blocked step');
  }
  return node;
};

type StubParams = {
  readonly ensureProjectMounted?: AppState['ensureProjectMounted'];
  readonly resolveMountBlockedStep: AppState['resolveMountBlockedStep'];
};

const stub = ({ ensureProjectMounted, resolveMountBlockedStep }: StubParams): void => {
  act(() => {
    useAppStore.setState({
      resolveMountBlockedStep,
      ...(ensureProjectMounted === undefined ? {} : { ensureProjectMounted }),
    });
  });
};

const click = async ({ name }: { readonly name: string }): Promise<void> => {
  await act(async () => {
    fireEvent.click(within(blockNode()).getByRole('button', { name }));
  });
};

const CREATED = { status: 'created' as const, createdMountId: NEW_MOUNT, mountIds: [NEW_MOUNT] };

const openPicker = async (): Promise<void> => {
  await click({ name: 'Add a project' });
  fireEvent.click(within(blockNode()).getByRole('checkbox', { name: 'payments-api' }));
};

describe('a step blocked on its branch', () => {
  it('names the branch it needs and offers to reattach it or use the one the session writes to', () => {
    show({ block: REATTACH_BLOCK });

    within(blockNode()).getByText('Step 3 is waiting for a branch');
    expect(blockNode().textContent).toContain(
      `Step 3 needs ${PINNED_BRANCH}, which was detached from this session.`,
    );
    expect(
      within(blockNode())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([`Reattach ${PINNED_BRANCH}`, `Use ${OTHER_BRANCH}`]);
  });

  it('asks the store to reattach the branch the step was pinned to', async () => {
    const resolveMountBlockedStep = vi.fn<AppState['resolveMountBlockedStep']>(
      async () => undefined,
    );
    show({ block: REATTACH_BLOCK });
    stub({ resolveMountBlockedStep });

    await click({ name: `Reattach ${PINNED_BRANCH}` });

    expect(resolveMountBlockedStep).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      choice: { kind: 'reattach' },
    });
  });

  it('asks the store to move the step to the branch the session writes to', async () => {
    const resolveMountBlockedStep = vi.fn<AppState['resolveMountBlockedStep']>(
      async () => undefined,
    );
    show({ block: REATTACH_BLOCK });
    stub({ resolveMountBlockedStep });

    await click({ name: `Use ${OTHER_BRANCH}` });

    expect(resolveMountBlockedStep).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      choice: { kind: 'use', mountId: OTHER_MOUNT },
    });
  });

  it('reports the failure and keeps the block when the store refuses', async () => {
    const reportError = vi.fn(async () => undefined);
    show({ block: REATTACH_BLOCK });
    act(() => {
      useAppStore.setState({
        reportError,
        resolveMountBlockedStep: vi.fn(async () => {
          throw new Error('That branch is not in this session anymore.');
        }),
      });
    });

    await click({ name: `Use ${OTHER_BRANCH}` });

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't start the step", sessionId: SESSION_ID }),
    );
    expect(blockNode().textContent).toContain(PINNED_BRANCH);
  });
});

describe('a step blocked with no branch left to write to', () => {
  it('offers only Add a project, then lists the projects with no folder in the session', async () => {
    show({ block: GONE_BLOCK });

    expect(
      within(blockNode())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Add a project']);
    await openPicker();

    const list = within(blockNode()).getByRole('list', { name: 'Projects' });
    expect(
      within(list)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('aria-label')),
    ).toEqual(['ledger-core', 'payments-api']);
    within(blockNode()).getByRole('button', { name: 'Mount payments-api' });
  });

  it('adds the project to this session, then starts the step on it', async () => {
    const ensureProjectMounted = vi.fn<AppState['ensureProjectMounted']>(async () => CREATED);
    const resolveMountBlockedStep = vi.fn<AppState['resolveMountBlockedStep']>(
      async () => undefined,
    );
    show({ block: GONE_BLOCK });
    stub({ ensureProjectMounted, resolveMountBlockedStep });
    await openPicker();

    await click({ name: 'Mount payments-api' });

    expect(ensureProjectMounted).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, projectId: PAYMENTS_ID }),
    );
    expect(resolveMountBlockedStep).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      choice: { kind: 'use', mountId: NEW_MOUNT },
    });
  });

  it('keeps the block and shows the error when the add fails, then retries to success', async () => {
    const ensureProjectMounted = vi
      .fn()
      .mockRejectedValueOnce(new Error('The folder is not a git repository.'))
      .mockResolvedValueOnce(CREATED);
    const resolveMountBlockedStep = vi.fn<AppState['resolveMountBlockedStep']>(
      async () => undefined,
    );
    show({ block: GONE_BLOCK });
    stub({ ensureProjectMounted, resolveMountBlockedStep });
    await openPicker();

    await click({ name: 'Mount payments-api' });

    expect(within(blockNode()).getByRole('alert').textContent).toContain(
      'The folder is not a git repository.',
    );
    expect(resolveMountBlockedStep).not.toHaveBeenCalled();
    expect(blockNode().textContent).toContain('Step 3 is waiting for a branch');

    await click({ name: 'Mount payments-api' });

    expect(ensureProjectMounted).toHaveBeenCalledTimes(2);
    expect(resolveMountBlockedStep).toHaveBeenCalledTimes(1);
    expect(within(blockNode()).queryByRole('alert')).toBeNull();
  });

  it('shows the error and keeps the block when starting the step fails', async () => {
    show({ block: GONE_BLOCK });
    stub({
      ensureProjectMounted: vi.fn<AppState['ensureProjectMounted']>(async () => CREATED),
      resolveMountBlockedStep: vi.fn(async () => {
        throw new Error('This step is not waiting for a branch anymore.');
      }),
    });
    await openPicker();

    await click({ name: 'Mount payments-api' });

    expect(within(blockNode()).getByRole('alert').textContent).toContain(
      'This step is not waiting for a branch anymore.',
    );
    screen.getByText('Step 3 is waiting for a branch');
  });
});
