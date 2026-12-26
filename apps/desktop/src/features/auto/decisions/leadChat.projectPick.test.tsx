// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { AgentId, MountId, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { brandedId } from '../../history/testing/brandedId';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { LeadProject } from './LeadProject';
import type { ProjectAsk } from '../chat/projectAskOf';

const SESSION_ID = brandedId<SessionId>({ value: 'session-explore' });
const ROOT_AGENT_ID = brandedId<AgentId>({ value: 'agent-lead' });
const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER_ID = brandedId<ProjectId>({ value: 'project-ledger-core' });
const NOTIFY_ID = brandedId<ProjectId>({ value: 'project-notify-relay' });
const LEDGER_MOUNT = brandedId<MountId>({ value: 'mount-ledger' });
const NEW_MOUNT = brandedId<MountId>({ value: 'mount-new' });

const ASK: ProjectAsk = {
  key: 'tree-1:1:project:implementer',
  roleNoun: 'implementer',
  mount: null,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    projects: [
      aProject({
        id: LEDGER_ID,
        name: 'ledger-core',
        workspaceId: WORKSPACE_ID,
        rootPath: '/work/harborline/ledger-core',
      }),
      aProject({
        id: NOTIFY_ID,
        name: 'notify-relay',
        workspaceId: WORKSPACE_ID,
        rootPath: '/work/harborline/notify-relay',
      }),
    ],
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: LEDGER_MOUNT,
          sessionId: SESSION_ID,
          projectId: LEDGER_ID,
          mountName: 'ledger-core',
          worktreePath: '/work/harborline/ledger-core/.goodboy/worktrees/gb-1',
          lastWorktreePath: null,
          repoRoot: '/work/harborline/ledger-core',
          branch: 'hl/ledger-rounding',
          baseBranch: 'main',
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 0,
        },
      ],
    },
  });
});

afterEach(cleanup);

const show = () => {
  render(<LeadProject id="project" sessionId={SESSION_ID} rootAgentId={ROOT_AGENT_ID} ask={ASK} />);
};

type AppState = ReturnType<StoryStore['getState']>;

type TurnParams = {
  readonly sendTurn: AppState['sendTurn'];
};

const useTurn = ({ sendTurn }: TurnParams): void => {
  act(() => {
    useAppStore.setState({ sendTurn });
  });
};

const projectRow = (name: string) => screen.getByRole('radio', { name: new RegExp(name) });

const projectBox = (name: string): HTMLElement =>
  within(screen.getByRole('list', { name: 'Projects' })).getByRole('checkbox', {
    name: new RegExp(name),
  });

describe('the project question of the Lead', () => {
  it('asks where the agent works and keeps the answer off until a project is picked', () => {
    show();

    screen.getByText('Where should the implementer work?');
    expect(screen.getByRole('button', { name: 'Use this project' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(projectRow('ledger-core'));

    expect(screen.getByRole('button', { name: 'Use ledger-core' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('answers with the picked project and tells the Lead to go on', async () => {
    const sendTurn = vi.fn<AppState['sendTurn']>(async () => ({ blockedOverBudget: false }));
    useTurn({ sendTurn });
    show();

    fireEvent.click(projectRow('ledger-core'));
    fireEvent.click(screen.getByRole('button', { name: 'Use ledger-core' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(1));
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: SESSION_ID,
        agentId: ROOT_AGENT_ID,
        content: 'Use ledger-core for the implementer.',
      }),
    );
  });

  it('mounts a project that is not in the session before it answers for both', async () => {
    const ensureProjectMounted = vi.fn(async () => ({
      status: 'created' as const,
      createdMountId: NEW_MOUNT,
      mountIds: [NEW_MOUNT],
    }));
    const sendTurn = vi.fn<AppState['sendTurn']>(async () => ({ blockedOverBudget: false }));
    act(() => {
      useAppStore.setState({ ensureProjectMounted, sendTurn });
    });
    show();

    fireEvent.click(projectRow('ledger-core'));
    fireEvent.click(screen.getByRole('radio', { name: /Another project/ }));
    fireEvent.click(projectBox('notify-relay'));
    fireEvent.click(screen.getByRole('button', { name: 'Use both' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(1));
    expect(ensureProjectMounted).toHaveBeenCalledTimes(1);
    expect(ensureProjectMounted).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, projectId: NOTIFY_ID }),
    );
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        content: 'Use ledger-core and notify-relay: start one implementer per project.',
      }),
    );
  });

  it('answers without a project through the Lead', async () => {
    const sendTurn = vi.fn<AppState['sendTurn']>(async () => ({ blockedOverBudget: false }));
    useTurn({ sendTurn });
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Answer without a project' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(1));
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({ content: 'No project, just answer in the chat.' }),
    );
    expect(screen.queryByRole('list', { name: 'Projects' })).toBeNull();
  });

  it('keeps the question and the pick when the answer fails, and sends again on retry', async () => {
    const sendTurn = vi
      .fn()
      .mockRejectedValueOnce(new Error('The Lead is still starting.'))
      .mockResolvedValue({ blockedOverBudget: false });
    useTurn({ sendTurn });
    show();

    fireEvent.click(projectRow('ledger-core'));
    fireEvent.click(screen.getByRole('button', { name: 'Use ledger-core' }));

    await screen.findByText(/The Lead is still starting/);
    expect(projectRow('ledger-core').getAttribute('aria-checked')).toBe('true');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Use ledger-core' })).toHaveProperty(
        'disabled',
        false,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Use ledger-core' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(2));
  });
});
