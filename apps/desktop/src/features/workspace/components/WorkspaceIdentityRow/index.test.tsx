// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ShellRail } from '@goodboy/ui';
import {
  brandId,
  type BaseDivergence,
  type Project,
  type ProjectId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { tooltipTextOf } from '../../../../__tests__/helpers/tooltip';
import { ToastProvider } from '../../../../shared/components/Toast';
import { WorkspaceIdentityRow } from './index';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';

const WORKSPACE_ID = 'ws-1' as WorkspaceId;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type ReportParams = {
  readonly state: BaseDivergence['state'];
  readonly behind?: number;
};

const reportOf = ({ state, behind = 0 }: ReportParams): BaseDivergence => ({
  state,
  base: 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind,
  checkoutBranch: 'main',
  uncommitted: 0,
  message: null,
});

const stubGit = (): void => {
  stubStoryInvoke({
    project_git_status: {
      state: 'ready',
      branch: 'main',
      headSubject: 'Bump the lockfile',
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
      upstream: 'origin/main',
      inProgress: null,
    },
    repo_identity: null,
    checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 3 },
    worktree_repo_default_base_branch: 'main',
    worktree_list_branch_names: ['main'],
  });
};

beforeEach(async () => {
  await resetStoryStore();
  stubGit();
  act(() => {
    useAppStore.setState({
      workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Acme', slug: 'acme' })],
      currentWorkspaceId: WORKSPACE_ID,
      projects: [
        buildStoryProject({
          id: 'proj-1' as ProjectId,
          workspaceId: WORKSPACE_ID,
          kind: 'repo',
          rootPath: '/code/monorepo',
        }),
      ],
    });
  });
});

afterEach(cleanup);

type RectParams = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

const renderMark = () =>
  render(
    <ToastProvider>
      <ShellRail label="Places" form="wide">
        <WorkspaceIdentityRow
          isCurrent={false}
          isStandIn={false}
          onOpenHome={vi.fn()}
          onOpenImpact={vi.fn()}
        />
      </ShellRail>
    </ToastProvider>,
  );

describe('WorkspaceIdentityRow', () => {
  it('names the workspace and keeps the repo out of the strip', () => {
    renderMark();

    expect(screen.getByText('Acme').textContent).toBe('Acme');
    expect(screen.queryByText('monorepo')).toBeNull();
  });

  it('carries the folder count and the switcher shortcut in the title', () => {
    renderMark();

    const trigger = screen.getByLabelText('Switch workspace: Acme');
    expect(trigger.getAttribute('title')).toBeNull();
    expect(tooltipTextOf({ element: trigger })).toBe(
      `Acme, 1 project${shortcutGlyphs('workspace.switcher')}`,
    );
  });

  it('opens the selector as a popover, not a full-screen layer', () => {
    renderMark();
    const trigger = screen.getByLabelText('Switch workspace: Acme');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('button', { name: 'New workspace' })).toHaveLength(1);
  });

  it('answers the global switcher shortcut', () => {
    renderMark();

    act(() => {
      window.dispatchEvent(new CustomEvent('goodboy:open-workspace-switcher'));
    });

    expect(screen.getAllByRole('button', { name: 'New workspace' })).toHaveLength(1);
  });

  it('sits first in the rail as a tile with the workspace word under it', () => {
    const { container } = renderMark();

    const item = container.querySelector('[data-shell-rail-item="workspace"]');
    expect(item?.querySelector('[data-workspace-tile]')?.textContent).toBe('A');
    expect(item?.closest('[data-slot="shell-rail-item"]')?.textContent).toContain('Acme');
  });

  it('opens to the right of the rail, 12px inside the window, never over the rail', () => {
    const rectOf = ({ left, top, width, height }: RectParams): DOMRect =>
      new DOMRect(left, top, width, height);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this.getAttribute('role') === 'dialog'
        ? rectOf({ left: 0, top: 0, width: 384, height: 480 })
        : rectOf({ left: 0, top: 40, width: 64, height: 48 });
    });
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);
    renderMark();

    fireEvent.click(screen.getByLabelText('Switch workspace: Acme'));

    const dialog = screen.getByRole('dialog', { name: 'Switch or open a workspace' });
    expect(Number.parseFloat(dialog.style.left)).toBeGreaterThanOrEqual(64);
    expect(Number.parseFloat(dialog.style.top)).toBeGreaterThanOrEqual(12);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps the Workspace door inside the switcher, with no second control on the row', () => {
    renderMark();

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByLabelText('Open Workspace')).toBeNull();
  });

  it('renders nothing without a workspace', () => {
    act(() => {
      useAppStore.setState({ workspaces: [], currentWorkspaceId: null });
    });
    const { container } = renderMark();

    expect(container.querySelector('[data-workspace-mark]')).toBeNull();
  });

  describe('when another workspace needs you', () => {
    const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
    const CASCADIA = brandId<WorkspaceId>({ value: 'ws-cascadia' });

    const entryOf = ({
      count,
      tone,
    }: {
      readonly count: number;
      readonly tone: 'danger' | 'warning';
    }) => ({
      count,
      tone,
      reasonWords: ['1 question for you'],
    });

    it('shows the number in amber on the row and says it in the label', () => {
      act(() => {
        useAppStore.setState({
          attentionFromDatabase: { [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      const mark = container.querySelector('[data-count-badge]');
      expect(mark?.getAttribute('data-placement')).toBe('corner');
      expect(mark?.getAttribute('data-count-badge')).toBe('warning');
      expect(
        screen
          .getByLabelText('Switch workspace: Acme, 2 sessions need you in other workspaces')
          .getAttribute('aria-expanded'),
      ).toBe('false');
    });

    it('adds the workspaces together and turns red when one of them is broken', () => {
      act(() => {
        useAppStore.setState({
          attentionFromDatabase: {
            [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }),
            [CASCADIA]: entryOf({ count: 1, tone: 'danger' }),
          },
        });
      });
      const { container } = renderMark();

      const mark = container.querySelector('[data-count-badge]');
      expect(mark?.getAttribute('data-count-badge')).toBe('danger');
      screen.getByLabelText('Switch workspace: Acme, 3 sessions need you in other workspaces');
    });

    it('leaves out the count of the workspace this window shows', () => {
      act(() => {
        useAppStore.setState({
          attentionFromWindows: { [WORKSPACE_ID]: entryOf({ count: 4, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      expect(container.querySelector('[data-count-badge]')).toBeNull();
    });

    it('prefers the report of the window that shows the workspace over the database', () => {
      act(() => {
        useAppStore.setState({
          windowPresence: { 'win-northwind': NORTHWIND },
          attentionFromDatabase: { [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }) },
          attentionFromWindows: { [NORTHWIND]: entryOf({ count: 5, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      expect(container.querySelector('[data-count-badge]')).not.toBeNull();
      screen.getByLabelText('Switch workspace: Acme, 5 sessions need you in other workspaces');
    });

    it('goes back to the database once no window shows the workspace', () => {
      act(() => {
        useAppStore.setState({
          windowPresence: {},
          attentionFromDatabase: { [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }) },
          attentionFromWindows: { [NORTHWIND]: entryOf({ count: 5, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      expect(container.querySelector('[data-count-badge]')).not.toBeNull();
      screen.getByLabelText('Switch workspace: Acme, 2 sessions need you in other workspaces');
    });

    it('shows nothing for a window report of zero over a stale database count', () => {
      act(() => {
        useAppStore.setState({
          windowPresence: { 'win-northwind': NORTHWIND },
          attentionFromDatabase: { [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }) },
          attentionFromWindows: { [NORTHWIND]: entryOf({ count: 0, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      expect(container.querySelector('[data-count-badge]')).toBeNull();
    });
  });

  describe('while switching workspace', () => {
    const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

    beforeEach(() => {
      act(() => {
        useAppStore.setState({
          workspaces: [
            buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Acme', slug: 'acme' }),
            buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
          ],
        });
      });
    });

    it('names the target on the chip and marks it busy', () => {
      act(() => {
        useAppStore.setState({ switchingToWorkspaceId: NORTHWIND });
      });
      renderMark();

      const trigger = screen.getByLabelText('Switch workspace: Acme');
      expect(trigger.getAttribute('aria-busy')).toBe('true');
      screen.getByText('Northwind');
      expect(screen.queryByText('Acme')).toBeNull();
    });

    it('keeps the old name and says the switch failed, then retries the same target', () => {
      const setCurrentWorkspace = vi.fn(async () => undefined);
      act(() => {
        useAppStore.setState({
          workspaceSwitchError: { workspaceId: NORTHWIND, message: 'boom' },
          setCurrentWorkspace,
        });
      });
      renderMark();

      screen.getByText('Acme');
      expect(screen.getByRole('alert').textContent).toContain("Couldn't open Northwind.");
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(setCurrentWorkspace).toHaveBeenCalledWith({ id: NORTHWIND });
    });

    it('shows the failed switch outside a clipping 320px bar, so the bar cannot cut it', () => {
      act(() => {
        useAppStore.setState({
          workspaceSwitchError: { workspaceId: NORTHWIND, message: 'boom' },
        });
      });
      render(
        <div data-testid="clip" style={{ width: 320, overflow: 'hidden' }}>
          <ShellRail label="Places" form="wide">
            <WorkspaceIdentityRow
              isCurrent={false}
              isStandIn={false}
              onOpenHome={vi.fn()}
              onOpenImpact={vi.fn()}
            />
          </ShellRail>
        </div>,
      );

      const alert = screen.getByRole('alert');
      expect(screen.getByTestId('clip').contains(alert)).toBe(false);
      expect(alert.closest('[data-anchored-layer]')?.parentElement).toBe(document.body);
    });
  });

  describe('the projects in the selector', () => {
    const projectsOf = ({ count }: { readonly count: number }): ReadonlyArray<Project> =>
      Array.from({ length: count }, (_, index) =>
        buildStoryProject({
          id: brandId<ProjectId>({ value: `proj-${index}` }),
          workspaceId: WORKSPACE_ID,
          name: `acme-svc-${index}`,
          kind: 'repo',
          baseBranch: 'main',
          rootPath: `/code/acme-svc-${index}`,
        }),
      );

    type SeedParams = {
      readonly count: number;
      readonly behind?: ReadonlyArray<number>;
    };

    const seed = ({ count, behind = [] }: SeedParams) => {
      const projects = projectsOf({ count });
      act(() => {
        useAppStore.setState({
          projects,
          repoDivergence: Object.fromEntries(
            projects.map((project, index) => [
              project.id,
              behind.includes(index)
                ? reportOf({ state: 'behind', behind: 3 })
                : reportOf({ state: 'up-to-date' }),
            ]),
          ),
        });
      });
    };

    const pulls = () =>
      storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'checkout_update_base');

    it('draws no badge while every project is up to date', () => {
      seed({ count: 2 });
      const { container } = renderMark();

      expect(container.querySelector('[data-count-badge]')).toBeNull();
      expect(screen.queryByLabelText('Switch workspace: Acme')).not.toBeNull();
    });

    it('draws a quiet count for the projects behind and names it', async () => {
      seed({ count: 3, behind: [0, 2] });
      const { container } = renderMark();

      await screen.findByLabelText('Switch workspace: Acme, 2 projects to pull');
      const badge = container.querySelector('[data-count-badge]');
      expect(badge?.getAttribute('data-placement')).toBe('corner');
      expect(badge?.getAttribute('data-count-badge')).toBe('neutral');
    });

    it('lists the projects in the selector popover under the current workspace, before the other workspaces', async () => {
      seed({ count: 3, behind: [1] });
      renderMark();
      await screen.findByLabelText('Switch workspace: Acme, 1 project to pull');

      fireEvent.click(screen.getByLabelText('Switch workspace: Acme, 1 project to pull'));

      const dialog = screen.getByRole('dialog', { name: 'Switch or open a workspace' });
      const current = within(dialog).getByRole('region', { name: 'Current workspace: Acme' });
      const projects = await within(dialog).findByRole('region', { name: 'Projects' });
      const switchGroup = within(dialog).getByRole('region', { name: 'Switch workspace' });
      const after = Node.DOCUMENT_POSITION_FOLLOWING;
      expect(current.compareDocumentPosition(projects) & after).toBeTruthy();
      expect(projects.compareDocumentPosition(switchGroup) & after).toBeTruthy();
      expect(within(projects).queryByText('3 behind')).not.toBeNull();
    });

    it('pulls a project with the same command the row always ran', async () => {
      seed({ count: 3, behind: [1] });
      renderMark();
      fireEvent.click(await screen.findByLabelText('Switch workspace: Acme, 1 project to pull'));

      const dialog = screen.getByRole('dialog', { name: 'Switch or open a workspace' });
      fireEvent.click(
        await within(dialog).findByRole('button', { name: 'Pull main in acme-svc-1' }),
      );

      await waitFor(() => expect(pulls()).toHaveLength(1));
      expect(pulls()[0]?.[1]).toEqual(
        expect.objectContaining({ checkoutPath: '/code/acme-svc-1', baseBranch: 'main' }),
      );
    });

    it('offers a filter only past six projects', async () => {
      seed({ count: 6 });
      renderMark();
      fireEvent.click(screen.getByLabelText('Switch workspace: Acme'));
      await screen.findByRole('region', { name: 'Projects' });
      expect(screen.queryByRole('searchbox', { name: 'Filter projects' })).toBeNull();

      cleanup();
      seed({ count: 7 });
      renderMark();
      fireEvent.click(screen.getByLabelText('Switch workspace: Acme'));
      await screen.findByRole('region', { name: 'Projects' });
      expect(screen.queryByRole('searchbox', { name: 'Filter projects' })).not.toBeNull();
    });

    it('closes on Escape and gives the focus back to the selector', async () => {
      seed({ count: 2, behind: [0] });
      renderMark();
      const trigger = await screen.findByLabelText('Switch workspace: Acme, 1 project to pull');
      fireEvent.click(trigger);
      await screen.findByRole('region', { name: 'Projects' });

      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

      await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));
      expect(document.activeElement).toBe(trigger);
    });
  });
});
