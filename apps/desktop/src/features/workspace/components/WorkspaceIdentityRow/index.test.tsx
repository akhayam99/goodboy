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
import { createOverlayWatch } from '../../../browser/createOverlayWatch';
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
        <WorkspaceIdentityRow isCurrent={false} />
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

  it('opens under the name, inside the window', () => {
    const rectOf = ({ left, top, width, height }: RectParams): DOMRect =>
      new DOMRect(left, top, width, height);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this.getAttribute('role') === 'dialog'
        ? rectOf({ left: 0, top: 0, width: 340, height: 320 })
        : rectOf({ left: 8, top: 44, width: 216, height: 32 });
    });
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);
    renderMark();

    fireEvent.click(screen.getByLabelText('Switch workspace: Acme'));

    const dialog = screen.getByRole('dialog', { name: 'Switch or open a workspace' });
    expect(Number.parseFloat(dialog.style.top)).toBeGreaterThanOrEqual(76);
    expect(Number.parseFloat(dialog.style.left)).toBeGreaterThanOrEqual(0);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('covers a browser pane it reaches over', () => {
    const view = document.createElement('div');
    document.body.append(view);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this === view ? new DOMRect(232, 40, 900, 800) : new DOMRect(8, 80, 340, 300);
    });
    const watch = createOverlayWatch();
    renderMark();
    expect(watch.covers({ view, rect: view.getBoundingClientRect() })).toBe(false);

    fireEvent.click(screen.getByLabelText('Switch workspace: Acme'));

    expect(createOverlayWatch().covers({ view, rect: view.getBoundingClientRect() })).toBe(true);
    watch.stop();
    view.remove();
    vi.restoreAllMocks();
  });

  it('closes on Escape and gives the focus back to the name', async () => {
    renderMark();
    const trigger = screen.getByLabelText('Switch workspace: Acme');
    fireEvent.click(trigger);
    await waitFor(() =>
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true),
    );

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));
    expect(document.activeElement).toBe(trigger);
  });

  it('starts in the search field when there are many workspaces', async () => {
    act(() => {
      useAppStore.setState({
        workspaces: Array.from({ length: 12 }, (_, index) =>
          buildStoryWorkspace({
            id: brandId<WorkspaceId>({ value: `ws-${index + 1}` }),
            name: `Acme ${index + 1}`,
            slug: `acme-${index + 1}`,
          }),
        ),
      });
    });
    renderMark();

    fireEvent.click(screen.getByLabelText('Switch workspace: Acme 1'));

    const field = await screen.findByRole('searchbox', { name: 'Search workspaces' });
    await waitFor(() => expect(document.activeElement).toBe(field));
  });

  it('is one button, with no second control on the row', () => {
    renderMark();

    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('is a tile in the top bar while the sidebar is hidden, with the same popover and dot', () => {
    act(() =>
      useAppStore.setState({
        unreadWorkspaceIds: new Set([brandId<WorkspaceId>({ value: 'ws-2' })]),
      }),
    );
    render(
      <ToastProvider>
        <WorkspaceIdentityRow isCurrent={false} place="bar" />
      </ToastProvider>,
    );

    const tile = screen.getByRole('button', {
      name: 'Switch workspace: Acme, activity in another workspace',
    });
    expect(tile.querySelector('[data-workspace-tile]')?.textContent).toBe('A');
    act(() => {
      window.dispatchEvent(new CustomEvent('goodboy:open-workspace-switcher'));
    });
    screen.getByRole('dialog', { name: 'Switch or open a workspace' });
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

    type DotParams = {
      readonly container: HTMLElement;
    };

    const dotOf = ({ container }: DotParams): Element | null =>
      container.querySelector('[data-slot="rail-mark"][data-dot]');

    beforeEach(() => {
      act(() => {
        useAppStore.setState({
          workspaces: [
            buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Acme', slug: 'acme' }),
            buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
            buildStoryWorkspace({ id: CASCADIA, name: 'Cascadia', slug: 'cascadia' }),
          ],
        });
      });
    });

    it('shows a yellow dot on the row, no number, and says the number in the label', () => {
      act(() => {
        useAppStore.setState({
          attentionFromDatabase: {
            [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }),
            [CASCADIA]: entryOf({ count: 1, tone: 'danger' }),
          },
        });
      });
      const { container } = renderMark();

      expect(container.querySelector('[data-count-badge]')).toBeNull();
      expect(dotOf({ container })?.getAttribute('data-dot')).toBe('warning');
      screen.getByLabelText('Switch workspace: Acme, 3 sessions need you in other workspaces');
    });

    it('is right for a workspace that was never opened here, from the database alone', () => {
      act(() => {
        useAppStore.setState({
          sessions: [],
          windowPresence: {},
          attentionFromWindows: {},
          attentionFromDatabase: { [NORTHWIND]: entryOf({ count: 1, tone: 'warning' }) },
        });
      });
      renderMark();

      screen.getByLabelText('Switch workspace: Acme, 1 session needs you in other workspaces');
    });

    it('shows no dot for a disconnected workspace', () => {
      act(() => {
        useAppStore.setState({
          workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Acme', slug: 'acme' })],
          attentionFromDatabase: { [NORTHWIND]: entryOf({ count: 2, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      expect(dotOf({ container })).toBeNull();
    });

    it('leaves out the count of the workspace this window shows', () => {
      act(() => {
        useAppStore.setState({
          attentionFromWindows: { [WORKSPACE_ID]: entryOf({ count: 4, tone: 'warning' }) },
        });
      });
      const { container } = renderMark();

      expect(dotOf({ container })).toBeNull();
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

      expect(dotOf({ container })).not.toBeNull();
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

      expect(dotOf({ container })).not.toBeNull();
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

      expect(dotOf({ container })).toBeNull();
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
            <WorkspaceIdentityRow isCurrent={false} />
          </ShellRail>
        </div>,
      );

      const alert = screen.getByRole('alert');
      expect(screen.getByTestId('clip').contains(alert)).toBe(false);
      expect(alert.closest('[data-anchored-layer]')?.parentElement).toBe(document.body);
    });
  });
});
