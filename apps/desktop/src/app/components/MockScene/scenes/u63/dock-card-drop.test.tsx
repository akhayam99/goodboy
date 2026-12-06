// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock({
    listNudgeEvents: async () => [],
    listArtifactComments: async () => [],
  }),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { dockGridOwner } from '../../../../../store/slices/drawer/dockGridWrites';
import { MountsScene } from '../MountsScene';

const SESSION_ID = brandId<SessionId>({ value: 'mock-session-mount-rows' });
const POSTINGS_MOUNT = brandId<MountId>({ value: 'mock-mount-ledger-postings' });
const BRANCH = 'fix/ledger-reconciliation-idempotent-postings';
const NO_PR_BRANCH = 'fix/ledger-reconciliation-statement-backfill';
const NO_PR_FOLDER = '~/code/harborline/ledger-core-backfill';
const PAGE = new DOMRect(0, 0, 900, 700);

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const seedPullRequest = (): void => {
  dockGridOwner.take({ sessionId: SESSION_ID });
  store.setState((state) => {
    const entry = state.mountGithub[POSTINGS_MOUNT];
    if (entry === undefined) {
      return {};
    }
    return {
      mountGithub: {
        ...state.mountGithub,
        [POSTINGS_MOUNT]: {
          ...entry,
          detail: { prNumber: 418, comments: [], reviews: [], reviewRequests: [], checks: [] },
          detailFetchedAt: entry.fetchedAt,
        },
      },
    };
  });
};

const stubGeometry = (): void => {
  class Observer {
    private readonly callback: (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;
    constructor(callback: Observer['callback']) {
      this.callback = callback;
    }
    observe(target: Element) {
      this.callback([
        { contentRect: { width: target.hasAttribute('data-drawer-edge') ? 44 : 2600 } },
      ]);
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', Observer);
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    if (this.hasAttribute('data-drawer-main')) {
      return PAGE;
    }
    if (this.hasAttribute('data-dock-scene')) {
      return new DOMRect(0, 0, 1500, 700);
    }
    return original.call(this);
  });
};

type PointParams = {
  readonly type: string;
  readonly x: number;
  readonly y: number;
};

const point = ({ type, x, y }: PointParams): void => {
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1 }));
  });
};

const nextFrame = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
};

type HandleParams = {
  readonly branch: string;
};

const handleOf = async ({ branch }: HandleParams): Promise<HTMLElement> =>
  screen.findByRole('link', { name: `Open ${branch} overview` });

const isDockUntouched = (): boolean =>
  store.getState().drawerGrid.columns.length === 0 &&
  store.getState().drawerGrid.bottom === undefined &&
  document.querySelector('[data-dock-bottom-pane]') === null;

type DragParams = {
  readonly from: Element;
};

const dragToFoot = async ({ from }: DragParams): Promise<void> => {
  fireEvent.pointerDown(from, { clientX: 300, clientY: 200, button: 0, buttons: 1 });
  point({ type: 'pointermove', x: 310, y: 220 });
  await nextFrame();
  point({ type: 'pointermove', x: 450, y: 660 });
  await nextFrame();
  await nextFrame();
  point({ type: 'pointerup', x: 450, y: 660 });
  await nextFrame();
};

describe('dragging an overview branch row to the foot of an empty dock', () => {
  beforeEach(async () => {
    await resetStoryStore();
    clearSceneInvoke();
    storySpies.tauriInvoke.mockImplementation((command, args) => {
      if (typeof command !== 'string') {
        throw new Error('The scene command must be a string.');
      }
      return sceneInvoke({ command, args });
    });
    stubGeometry();
  });

  afterEach(() => {
    cleanup();
    clearSceneInvoke();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the pull request page with its title in the bottom panel', async () => {
    render(<MountsScene variant="full" onSeeded={seedPullRequest} />);

    await dragToFoot({ from: await handleOf({ branch: BRANCH }) });

    await waitFor(() => expect(store.getState().drawerGrid.bottom?.keys).toEqual(['pull-request']));
    const paneOf = () => document.querySelector('[data-dock-bottom-pane="pull-request"]');
    await waitFor(() =>
      expect(paneOf()?.querySelector('[data-drawer-header]')?.textContent ?? '').toContain(
        '#418 Make ledger postings idempotent',
      ),
    );
    expect(paneOf()?.textContent ?? '').toContain('Checks');
    expect(document.querySelectorAll('[data-drawer-header]')).toHaveLength(1);
  });

  it('opens a terminal in the branch folder for a branch with no pull request', async () => {
    render(<MountsScene variant="full" onSeeded={seedPullRequest} />);

    await dragToFoot({ from: await handleOf({ branch: NO_PR_BRANCH }) });

    await waitFor(() => expect(store.getState().drawerGrid.bottom?.keys).toEqual(['terminal']));
    const tabs = Object.values(store.getState().terminalTabs).flat();
    expect(tabs.map((tab) => tab.cwd)).toEqual([NO_PR_FOLDER]);
    await waitFor(() =>
      expect(
        document.querySelector('[data-dock-bottom-pane="terminal"] [data-drawer-header]'),
      ).not.toBeNull(),
    );
  });

  it('opens nothing when the drag starts on the open button of a row', async () => {
    render(<MountsScene variant="full" onSeeded={seedPullRequest} />);

    await dragToFoot({ from: await screen.findByLabelText('Open PR #412') });

    expect(isDockUntouched()).toBe(true);
  });

  it('opens nothing when the drag starts on the project card head', async () => {
    render(<MountsScene variant="full" onSeeded={seedPullRequest} />);
    await handleOf({ branch: BRANCH });
    const head = document.querySelector(
      '[data-board-project="ledger-core"] [data-board-project-head]',
    );
    if (head === null) {
      throw new Error('the project card has a head');
    }

    await dragToFoot({ from: head });

    expect(isDockUntouched()).toBe(true);
  });

  it('names a tabbed pull request by its number and keeps the title for screen readers', async () => {
    render(<MountsScene variant="full" onSeeded={seedPullRequest} />);
    await handleOf({ branch: BRANCH });
    await act(async () => {
      store.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
      await store.getState().openDockTool({
        sessionId: SESSION_ID,
        request: {
          kind: 'pull-request',
          sessionId: SESSION_ID,
          payload: { mountId: POSTINGS_MOUNT },
        },
        target: { at: 'tab', key: 'monitoring' },
      });
    });

    const tab = await screen.findByRole('tab', {
      name: /^Pull request #418: Make ledger postings idempotent/,
    });
    expect(tab.querySelector('[data-tab-label]')?.textContent).toBe('#418');
  });
});
