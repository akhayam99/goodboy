// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () => {
  const { repoModuleMock } = await import('../../../store/storyHarness');
  const { aGitStatusOf } = await import('../../../features/workspace/testing/aGitStatusOf');
  return {
    ...repoModuleMock(),
    projectGitStatus: vi.fn(async () => aGitStatusOf({ state: 'ready' })),
  };
});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type ProjectId, type WorkspaceId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { projectSectionOf } from '../../../features/workspace/projectSection';
import { ToastProvider } from '../../../shared/components/Toast';
import { WorkspacePage } from './index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const WAIT = { timeout: 5_000 };

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

const LEDGER_CORE = aProject({
  workspaceId: WORKSPACE_ID,
  name: 'ledger-core',
  description: null,
});
const NOTIFY_RELAY = aProject({
  workspaceId: WORKSPACE_ID,
  name: 'notify-relay',
  description: 'Sends the receipts',
});

let useAppStore: StoryStore;

const Harness = () => {
  const studio = useAppStore((state) => state.appStudio);
  if (studio?.kind !== 'workspace') {
    return null;
  }
  return (
    <WorkspacePage
      workspace={workspace}
      tab={studio.tab}
      section={studio.section ?? null}
      row={studio.row ?? null}
      flow={studio.flow ?? null}
      onClose={() => undefined}
    />
  );
};

const openOverview = (): void => {
  useAppStore.getState().navigate({
    studio: { kind: 'workspace', tab: 'overview', section: null },
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    budget_rule_list: () => [],
    budget_alerts_list: () => [],
    worktree_repo_default_base_branch: 'main',
    goodboy_ignore_status: { source: 'unknown', path: null, line: null },
    project_scripts_scan: [],
    worktree_carry_candidates: [],
    worktree_setup_proposal: null,
    folder_git_probe: null,
  });
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    projects: [LEDGER_CORE, NOTIFY_RELAY],
  });
});

afterEach(() => {
  cleanup();
});

describe('a project row of the Overview', () => {
  it('opens the editor of that project and puts focus in an empty Description', async () => {
    openOverview();
    render(<Harness />, { wrapper: ToastProvider });

    fireEvent.click(await screen.findByRole('button', { name: 'Edit ledger-core' }, WAIT));

    const field = await screen.findByRole('textbox', { name: 'Description of ledger-core' }, WAIT);
    expect(document.activeElement).toBe(field);
    expect(screen.queryByRole('textbox', { name: 'Description of notify-relay' })).toBeNull();
  });

  it('opens on Enter and puts focus on the row when the project has a description', async () => {
    openOverview();
    render(<Harness />, { wrapper: ToastProvider });
    const row = await screen.findByRole('button', { name: /^Edit notify-relay/ }, WAIT);
    row.focus();

    await userEvent.keyboard('{Enter}');

    const field = await screen.findByRole('textbox', { name: 'Description of notify-relay' }, WAIT);
    expect(field).toBeDefined();
    const name = screen.getByRole('button', { name: 'Edit notify-relay', expanded: true });
    expect(document.activeElement).toBe(name);
  });

  it('keeps the write of a description on its project', async () => {
    openOverview();
    render(<Harness />, { wrapper: ToastProvider });
    fireEvent.click(await screen.findByRole('button', { name: 'Edit ledger-core' }, WAIT));
    const field = await screen.findByRole('textbox', { name: 'Description of ledger-core' }, WAIT);

    fireEvent.change(field, { target: { value: 'Posts every payout' } });
    fireEvent.keyDown(field, { key: 'Enter' });

    await act(async () => {
      await vi.waitFor(() => {
        const projects = useAppStore.getState().projects;
        expect(projects.find((project) => project.id === LEDGER_CORE.id)?.description).toBe(
          'Posts every payout',
        );
      }, WAIT);
    });
    expect(
      useAppStore.getState().projects.find((project) => project.id === NOTIFY_RELAY.id)
        ?.description,
    ).toBe('Sends the receipts');
  });

  it('goes back to the Overview', async () => {
    openOverview();
    render(<Harness />, { wrapper: ToastProvider });
    fireEvent.click(await screen.findByRole('button', { name: 'Edit ledger-core' }, WAIT));
    await screen.findByRole('textbox', { name: 'Description of ledger-core' }, WAIT);

    act(() => useAppStore.getState().back());

    expect(await screen.findByRole('button', { name: 'Edit ledger-core' }, WAIT)).toBeDefined();
    expect(useAppStore.getState().appStudio).toMatchObject({ tab: 'overview' });
  });

  it('opens the Projects tab as before for a project that is gone', async () => {
    useAppStore.getState().navigate({
      studio: {
        kind: 'workspace',
        tab: 'projects',
        section: projectSectionOf({ projectId: brandId<ProjectId>({ value: 'removed' }) }),
      },
    });
    render(<Harness />, { wrapper: ToastProvider });

    await screen.findByRole('button', { name: 'Edit details' }, WAIT);
    expect(screen.queryByRole('textbox', { name: /^Description of/ })).toBeNull();
  });
});
