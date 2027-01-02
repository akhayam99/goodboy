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
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../../store/storyHarness')).repoModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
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
import { ToastProvider } from '../../../shared/components/Toast';
import { WorkspacePage } from './index';
import { aGitStatusOf } from '../../../features/workspace/testing/aGitStatusOf';
import { aSecurityFindingIn } from '../../../features/workspace/testing/aSecurityFindingIn';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const WAIT = { timeout: 5_000 };

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

let useAppStore: StoryStore;

const Harness = () => {
  const studio = useAppStore((state) => state.appStudio);
  if (studio?.kind !== 'workspace') {
    return null;
  }
  return (
    <ToastProvider>
      <WorkspacePage
        workspace={workspace}
        tab={studio.tab}
        section={studio.section ?? null}
        row={studio.row ?? null}
        flow={studio.flow ?? null}
        onClose={() => undefined}
      />
    </ToastProvider>
  );
};

const open = ({
  tab,
  row,
}: {
  readonly tab: 'overview' | 'projects' | 'workflows' | 'rules' | 'models' | null;
  readonly row?: string;
}): void => {
  useAppStore.getState().navigate({
    studio: { kind: 'workspace', tab, section: null, ...(row === undefined ? {} : { row }) },
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    permission_rule_list: () => [],
    permission_audit_list: () => [],
    folder_git_probe: () => null,
    budget_rule_list: () => [],
    budget_alerts_list: () => [],
  });
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: WORKSPACE_ID });
});

afterEach(() => {
  cleanup();
});

type TabParams = {
  readonly name: string;
};

const tabOf = ({ name }: TabParams): HTMLElement =>
  within(screen.getByRole('tablist', { name: 'Workspace sections' })).getByRole('tab', { name });

const MENU = 'More for this workspace';
const RESTORE = 'Put every rule back to default';

const pickFromMenu = async (item: string): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: MENU }, WAIT));
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
};

describe('the Workspace page', () => {
  it('names the workspace in the head and lists its tabs', async () => {
    open({ tab: null });
    render(<Harness />);

    expect(await screen.findByRole('heading', { name: 'Harborline' }, WAIT)).toBeDefined();
    const tabs = within(screen.getByRole('tablist', { name: 'Workspace sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(['Overview', 'Projects', 'Workflows', 'Rules', 'Models']);
  });

  it('pulls a project that is behind from Projects, in this workspace', async () => {
    const project = aProject({
      workspaceId: WORKSPACE_ID,
      name: 'payments-api',
      kind: 'repo',
      rootPath: '/work/payments-api',
      baseBranch: 'main',
    });
    const pullRepoBases = vi.fn(async () => []);
    stubStoryInvoke({
      budget_rule_list: () => [],
      budget_alerts_list: () => [],
      folder_git_probe: null,
      goodboy_ignore_status: { source: 'unknown', path: null, line: null },
    });
    useAppStore.setState({
      projects: [project],
      checkRepoDivergence: async () => 'skipped',
      loadProjectGitStatus: async () => undefined,
      pullRepoBases,
      repoDivergence: {
        [project.id]: {
          state: 'behind',
          base: 'main',
          upstream: 'origin/main',
          ahead: 0,
          behind: 3,
          checkoutBranch: 'main',
          uncommitted: 0,
          message: null,
        },
      },
    });
    open({ tab: 'projects' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Pull main in payments-api' }, WAIT));
    screen.getByText('3 behind');

    await waitFor(() =>
      expect(pullRepoBases).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        projectIds: [project.id],
      }),
    );
  });

  it('pulls from the row of the project on the Overview, and keeps a refusal there', async () => {
    const project = aProject({
      workspaceId: WORKSPACE_ID,
      name: 'payments-api',
      kind: 'repo',
      rootPath: '/work/payments-api',
      baseBranch: 'main',
    });
    const refusal =
      'The new commits also change a.ts, b.ts, c.ts and 2 more. Commit or move your copies, then pull again.';
    stubStoryInvoke({
      budget_rule_list: () => [],
      budget_alerts_list: () => [],
      project_git_status: null,
    });
    useAppStore.setState({
      projects: [project],
      checkRepoDivergence: async () => 'skipped',
      loadProjectGitStatus: async () => undefined,
      pullRepoBases: async () => {
        useAppStore.setState({
          repoPull: {
            [project.id]: {
              kind: 'refused',
              behind: 1,
              reason: refusal,
              gitWords: null,
              isPassing: false,
            },
          },
        });
        return [];
      },
      repoDivergence: {
        [project.id]: {
          state: 'behind',
          base: 'main',
          upstream: 'origin/main',
          ahead: 0,
          behind: 1,
          checkoutBranch: 'main',
          uncommitted: 16,
          message: null,
        },
      },
    });
    open({ tab: 'overview' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Pull main in payments-api' }, WAIT));

    const alert = await screen.findByText(refusal, { selector: '[role="alert"]' }, WAIT);
    expect(alert.closest('[data-overview-row]')).not.toBeNull();
    screen.getByRole('button', { name: 'Open in Terminal: payments-api' });
    screen.getByRole('button', { name: 'Pull main in payments-api' });
  });

  it('opens on Overview when the address names no tab', async () => {
    open({ tab: null });
    render(<Harness />);

    expect(
      await screen.findByText('No projects yet. Add a repo or a folder to start.', {}, WAIT),
    ).toBeDefined();
    expect(tabOf({ name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
  });

  it('opens the form on the Projects tab from Edit details', async () => {
    open({ tab: 'overview' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit details' }, WAIT));

    expect(await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT)).toBeDefined();
    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'projects',
      section: 'details',
    });
  });

  it('closes the form on Cancel and leaves the projects', async () => {
    open({ tab: 'projects' });
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit details' }, WAIT));

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }, WAIT));

    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull(),
    );
    screen.getByRole('button', { name: 'Edit details' });
  });

  it('highlights the Name field and clears the row focus when search opens it', async () => {
    open({ tab: 'projects', row: 'workspace-name' });
    render(<Harness />);

    const name = await screen.findByRole('textbox', { name: 'Workspace name' }, WAIT);
    await waitFor(() =>
      expect(name.closest('section')?.hasAttribute('data-highlighted')).toBe(true),
    );
    await waitFor(() => {
      const studio = useAppStore.getState().appStudio;
      expect(studio?.kind === 'workspace' ? studio.row : null).toBeFalsy();
    });
  });

  it('starts Projects with the projects, the form one press away', async () => {
    open({ tab: 'projects' });
    render(<Harness />);

    await screen.findByRole('button', { name: 'Edit details' }, WAIT);
    expect(tabOf({ name: 'Projects' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
  });

  it('opens Projects on the form that adds one from the session, and Cancel leaves the projects', async () => {
    const { openAddProject } =
      await import('../../../features/session/components/SessionOverviewPane/ProjectMountRows/openAddProject');
    openAddProject();
    render(<Harness />);

    await screen.findByRole('form', { name: 'Add a folder' }, WAIT);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'Add a folder' })).toBeNull();
    expect(tabOf({ name: 'Projects' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows the Models body on the Models tab', async () => {
    open({ tab: 'models' });
    render(<Harness />);

    expect(await screen.findByRole('region', { name: 'Order' }, WAIT)).toBeDefined();
    expect(screen.queryByRole('textbox', { name: 'Workspace name' })).toBeNull();
    expect(tabOf({ name: 'Models' }).getAttribute('aria-selected')).toBe('true');
  });

  it('keeps the tab in the address when the tab changes', async () => {
    open({ tab: null });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Models' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'models',
      section: null,
    });
    expect(await screen.findByRole('region', { name: 'Order' }, WAIT)).toBeDefined();

    fireEvent.click(tabOf({ name: 'Projects' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'projects',
      section: null,
    });
  });

  it('opens the restore flow from the head of the page and keeps it in the address', async () => {
    open({ tab: 'rules' });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: RESTORE }, WAIT));

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'workspace', flow: 'restore' });
  });

  it('opens the copy flow from the menu of the page once another workspace exists', async () => {
    const other = buildStoryWorkspace({
      id: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
      name: 'Northwind',
      slug: 'northwind',
    });
    useAppStore.setState({ workspaces: [workspace, other] });
    open({ tab: 'rules' });
    render(<Harness />);

    await pickFromMenu('Copy settings from a workspace');

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'workspace', flow: 'copy' });
  });

  it('draws the restore as a button, no menu, while there is no other workspace', async () => {
    open({ tab: 'models' });
    render(<Harness />);

    await screen.findByRole('button', { name: RESTORE }, WAIT);
    expect(screen.queryByRole('button', { name: MENU })).toBeNull();
  });

  it('puts the open findings count on the Rules tab and none when there are none', async () => {
    open({ tab: 'projects' });
    render(<Harness />);
    const rules = await screen.findByRole('tab', { name: /^Rules/ }, WAIT);
    expect(rules.textContent).toBe('Rules');

    act(() => {
      useAppStore.setState({
        openSecurityFindings: {
          [WORKSPACE_ID]: ['finding-1', 'finding-2', 'finding-3'].map((id) =>
            aSecurityFindingIn({ workspaceId: WORKSPACE_ID, id }),
          ),
        },
      });
    });

    expect((await screen.findByRole('tab', { name: /^Rules/ }, WAIT)).textContent).toContain('3');
    expect(screen.getByRole('tab', { name: /^Projects/ }).textContent).toBe('Projects');
  });

  it('puts the missing folders count on the Projects tab and none when there are none', async () => {
    const missing = aProject({ workspaceId: WORKSPACE_ID });
    open({ tab: 'rules' });
    render(<Harness />);
    const projects = await screen.findByRole('tab', { name: /^Projects/ }, WAIT);
    expect(projects.textContent).toBe('Projects');

    act(() => {
      useAppStore.setState({
        projects: [...useAppStore.getState().projects, missing],
        projectGitStatus: { [missing.id]: aGitStatusOf({ state: 'missing' }) },
      });
    });

    expect((await screen.findByRole('tab', { name: /^Projects/ }, WAIT)).textContent).toContain(
      '1',
    );
    expect(screen.getByRole('tab', { name: /^Rules/ }).textContent).toBe('Rules');
  });

  it('falls back to Overview for a tab it does not know', async () => {
    render(
      <WorkspacePage
        workspace={workspace}
        tab="unknown"
        section={null}
        row={null}
        flow={null}
        onClose={() => undefined}
      />,
    );

    expect(await screen.findByRole('button', { name: 'Edit details' }, WAIT)).toBeDefined();
    expect(tabOf({ name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
  });

  it('leaves the details line out when the workspace has none', async () => {
    open({ tab: 'overview' });
    render(<Harness />);

    await screen.findByRole('button', { name: 'Edit details' }, WAIT);
    expect(screen.queryByText(/A client|A team|Just you/)).toBeNull();
  });
});
