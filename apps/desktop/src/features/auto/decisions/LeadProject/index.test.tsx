// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type {
  AgentId,
  IsoDateTime,
  MountId,
  ProjectId,
  SessionId,
  SessionMountView,
  WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { brandedId } from '../../../history/testing/brandedId';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { LeadProject } from '.';
import type { ProjectAsk } from '../../chat/projectAskOf';

const SESSION_ID = brandedId<SessionId>({ value: 'session-explore' });
const ROOT_AGENT_ID = brandedId<AgentId>({ value: 'agent-lead' });
const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const PROJECT_ID = brandedId<ProjectId>({ value: 'project-notify-relay' });
const NEW_MOUNT = brandedId<MountId>({ value: 'mount-new' });
const OTHER_MOUNT = brandedId<MountId>({ value: 'mount-other-window' });
const BRANCH = 'ak/feat-new-explore';

const ASK: ProjectAsk = {
  key: 'tree-1:1:mount_missing:implementer:notify-relay',
  roleNoun: 'implementer',
  mount: {
    project: 'notify-relay',
    branch: BRANCH,
    reason: 'The user asked for a worktree on this branch.',
  },
};

const AT = brandedId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' });

const FORKED = {
  id: NEW_MOUNT,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'notify-relay',
  worktreePath: '/work/harborline/notify-relay/.goodboy/worktrees/new',
  lastWorktreePath: null,
  repoRoot: '/work/harborline/notify-relay',
  branch: BRANCH,
  baseBranch: 'main',
  parallelIndex: 1,
  repoSlug: null,
  isAttached: true,
  diskState: 'present',
  revision: 0,
  createdAt: AT,
  updatedAt: AT,
} satisfies SessionMountView;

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
        id: PROJECT_ID,
        name: 'notify-relay',
        workspaceId: WORKSPACE_ID,
        baseBranch: 'main',
        rootPath: '/work/harborline/notify-relay',
      }),
    ],
    sessionProjectMounts: {},
  });
});

afterEach(cleanup);

const show = () => {
  render(<LeadProject id="project" sessionId={SESSION_ID} rootAgentId={ROOT_AGENT_ID} ask={ASK} />);
};

const HARBORLINE_ID = brandedId<ProjectId>({ value: 'project-harborline' });
const LEDGER_ID = brandedId<ProjectId>({ value: 'project-ledger-core' });
const LEDGER_MOUNT = brandedId<MountId>({ value: 'mount-ledger' });

const HARBORLINE = aProject({
  id: HARBORLINE_ID,
  name: 'harborline',
  workspaceId: WORKSPACE_ID,
  kind: 'folder',
  rootPath: '/work/harborline',
});

const LEDGER = aProject({
  id: LEDGER_ID,
  name: 'ledger-core',
  workspaceId: WORKSPACE_ID,
  baseBranch: 'main',
  rootPath: '/work/ledger-core',
});

const WHERE: ProjectAsk = {
  key: 'tree-1:1:mount_ambiguous:implementer',
  roleNoun: 'Implementer',
  mount: null,
};

const showWhere = () => {
  render(
    <LeadProject id="project" sessionId={SESSION_ID} rootAgentId={ROOT_AGENT_ID} ask={WHERE} />,
  );
};

describe('the place card with a project that works in its folder', () => {
  it('lists the folder first, then the branches, then another project', () => {
    act(() => {
      useAppStore.setState((state) => ({
        projects: [...state.projects, LEDGER, HARBORLINE],
        sessionProjectMounts: {
          [SESSION_ID]: [
            {
              ...FORKED,
              mountId: LEDGER_MOUNT,
              projectId: LEDGER_ID,
              mountName: 'ledger-core',
              branch: 'ak/feat-retry',
            },
          ],
        },
      }));
    });
    showWhere();

    screen.getByRole('group', { name: 'Where should the Implementer work?' });
    const rows = screen.getAllByRole('radio').map((row) => row.textContent);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('harborline');
    expect(rows[0]).toContain('In the folder');
    expect(rows[1]).toContain('ledger-core');
    expect(rows[1]).toContain('ak/feat-retry');
    expect(rows[2]).toContain('Another project');
  });

  it('answers the Lead with the folder and mounts nothing', async () => {
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));
    const ensureProjectMounted = vi.fn(async () => ({
      status: 'in-place' as const,
      mountIds: [],
    }));
    act(() => {
      useAppStore.setState({ projects: [HARBORLINE], sendTurn, ensureProjectMounted });
    });
    showWhere();

    fireEvent.click(screen.getByRole('radio', { name: /harborline/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Use harborline' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(1));
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({ content: 'Use harborline for the Implementer.' }),
    );
    expect(ensureProjectMounted).not.toHaveBeenCalled();
  });

  it('offers no other project when the workspace has only folders', () => {
    act(() => {
      useAppStore.setState({ projects: [HARBORLINE] });
    });
    showWhere();

    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.queryByText('Another project')).toBeNull();
  });

  it('says a missing folder is missing and does not send the Lead there', () => {
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));
    act(() => {
      useAppStore.setState({
        projects: [HARBORLINE],
        folderPresence: { [HARBORLINE_ID]: 'missing' },
        sendTurn,
      });
    });
    showWhere();

    const row = screen.getByRole('radio', { name: /harborline/ });
    expect(row.textContent).toContain('Folder missing');
    fireEvent.click(row);
    fireEvent.click(screen.getByRole('button', { name: 'Use harborline' }));
    expect(sendTurn).not.toHaveBeenCalled();
  });
});

describe('the mount card of the Lead', () => {
  it('names the need and the branch, with one primary button and the ways out', () => {
    show();

    screen.getByRole('group', { name: 'Mount notify-relay?' });
    screen.getByText(`A branch on ${BRANCH} starts from main.`);
    screen.getByRole('button', { name: 'Mount notify-relay' });
    screen.getByRole('button', { name: 'Another project' });
    screen.getByRole('button', { name: 'Answer without a project' });
    expect(screen.queryByRole('list', { name: 'Projects' })).toBeNull();
  });

  it('adds the named project on the named branch, then answers the Lead so it goes on', async () => {
    const ensureProjectMounted = vi.fn(async () => ({
      status: 'created' as const,
      createdMountId: NEW_MOUNT,
      mountIds: [NEW_MOUNT],
    }));
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));
    act(() => {
      useAppStore.setState({ ensureProjectMounted, sendTurn });
    });
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Mount notify-relay' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(1));
    expect(ensureProjectMounted).toHaveBeenCalledTimes(1);
    expect(ensureProjectMounted).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: SESSION_ID,
        projectId: PROJECT_ID,
        branch: BRANCH,
        reason: ASK.mount?.reason,
      }),
    );
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: SESSION_ID,
        agentId: ROOT_AGENT_ID,
        content: `Mounted notify-relay on ${BRANCH}. Go on with my request.`,
      }),
    );
  });

  it('opens the asked branch beside one that another window added', async () => {
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));
    const forkMount = vi.fn(async () => FORKED);
    stubStoryInvoke({ worktree_list_branch_names: ['main', 'ak/other-window'] });
    act(() => {
      useAppStore.setState({
        sendTurn,
        forkMount,
        loadSessionMounts: async () => [],
        ensureProjectMounted: async () => {
          useAppStore.setState({
            sessionProjectMounts: {
              [SESSION_ID]: [
                {
                  mountId: OTHER_MOUNT,
                  sessionId: SESSION_ID,
                  projectId: PROJECT_ID,
                  mountName: 'notify-relay',
                  worktreePath: '/work/harborline/notify-relay/.goodboy/worktrees/other',
                  lastWorktreePath: null,
                  repoRoot: '/work/harborline/notify-relay',
                  branch: 'ak/other-window',
                  baseBranch: null,
                  parallelIndex: 1,
                  isAttached: true,
                  diskState: 'present',
                  revision: 0,
                },
              ],
            },
          });
          return { status: 'already-mounted' as const, mountIds: [OTHER_MOUNT] };
        },
      });
    });
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Mount notify-relay' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(1));
    expect(forkMount).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, projectId: PROJECT_ID, branch: BRANCH }),
    );
  });

  it('keeps the card with the reason when the mount fails', async () => {
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));
    act(() => {
      useAppStore.setState({
        sendTurn,
        ensureProjectMounted: vi.fn(async () => {
          throw new Error('The branch is already used by another worktree.');
        }),
      });
    });
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Mount notify-relay' }));

    await screen.findByText(/already used by another worktree/);
    screen.getByRole('group', { name: 'Mount notify-relay?' });
    expect(sendTurn).not.toHaveBeenCalled();
  });
});
