// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/api/webview', () => ({
  getCurrentWebview: () => ({ setZoom: async () => undefined }),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, screen, within } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import { selectDockDrawer } from '../../store/slices/drawer/selectDockDrawer';
import type { BrowserTab } from '../../store/slices/browser/types';
import { appliedZoom } from '../../shared/lib/appliedZoom';
import { storySpies } from '../../store/storyHarness';
import { useNativePlacement } from '../../features/browser/hooks/useNativePlacement';
import { installSceneJourney } from './sceneJourney';

const journey = installSceneJourney();

const dockKind = (): string | null =>
  selectDockDrawer({ state: journey.store().getState() })?.kind ?? null;

const toolsRail = (): HTMLElement => screen.getByRole('toolbar', { name: 'Tools' });

const pressTool = async ({ name }: { readonly name: 'Terminal' | 'Browser' }): Promise<void> => {
  const button = within(toolsRail()).getByRole('button', { name: new RegExp(`^${name}`) });
  await act(async () => {
    button.click();
    await vi.advanceTimersByTimeAsync(400);
  });
};

describe('journey: the Lead page is the chat', () => {
  it('draws no Agents rail and one page head with the session name, crumbs and the Lead title', async () => {
    await journey.mount({ name: 'run-page-many' });

    expect(screen.queryByRole('complementary', { name: 'Agents' })).toBeNull();
    expect(screen.queryByRole('tree', { name: 'Agents' })).toBeNull();
    expect(journey.partOf({ selector: '[data-testid="overview-title"]' }).textContent).not.toBe('');
    expect(journey.crumbsOf()[0]).toBe(
      journey.partOf({ selector: '[data-testid="overview-title"]' }).textContent,
    );
    expect(journey.partOf({ selector: '[data-session-head-page] h1' }).textContent).not.toBe('');
    expect(journey.partOf({ selector: '[data-session-aside]' }).childElementCount).toBe(0);
  });

  it('opens an agent page with one page head, its trail, and its chat', async () => {
    await journey.mount({ name: 'agentlead' });

    expect(journey.partOf({ selector: '[data-testid="overview-title"]' }).textContent).not.toBe('');
    expect(journey.crumbsOf()[0]).toBe(
      journey.partOf({ selector: '[data-testid="overview-title"]' }).textContent,
    );
    const row = journey.partOf({ selector: '[data-session-head-page]' });
    expect(within(row).getByRole('heading', { level: 1 }).textContent).not.toBe('');
    expect(journey.view().agentId).not.toBeNull();
    expect(screen.getAllByRole('button', { name: 'copy message' }).length).toBeGreaterThan(0);
  });
});

describe('journey: the board scene draws the tools rail', () => {
  it('lists the five tools on the rail of the board, all closed', async () => {
    await journey.mount({ name: 'ux39-p10-board' });

    screen.getByRole('heading', { name: 'Board' });
    expect(journey.location().place.at).toBe('board');
    const pressed = within(toolsRail())
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-pressed'));
    expect(pressed).toEqual(['false', 'false', 'false', 'false', 'false']);
    expect(dockKind()).toBeNull();
  });
});

describe('journey: the Terminal and Browser docks with the tools in the header', () => {
  it.each([
    ['panel-frame-terminal', 'terminal'],
    ['panel-frame-browser', 'browser'],
  ] as const)(
    'draws the %s dock card first, with the tools in the header and none on the window edge',
    async (name, kind) => {
      await journey.mount({ name });

      expect(dockKind()).toBe(kind);
      const container = journey.partOf({ selector: '[data-container="drawer"]' });
      expect(container.children[0]?.hasAttribute('data-drawer-card')).toBe(true);
      expect(container.children[1]?.hasAttribute('data-drawer-edge')).toBe(true);
      expect(container.children[1]?.childElementCount).toBe(0);
      expect(container.contains(toolsRail())).toBe(false);
      expect(container.lastElementChild).toBe(container.children[1]);
      expect(
        journey.partOf({ selector: '[aria-label="Side panel"]' }).getAttribute('data-drawer-mode'),
      ).toBe('push');
    },
  );

  it('opens the two docks together from the rail and closes each with its own button', async () => {
    await journey.mount({ name: 'panel-frame-terminal' });
    expect(dockKind()).toBe('terminal');

    await pressTool({ name: 'Browser' });
    expect(
      ['Terminal', 'Browser'].map((name) =>
        within(toolsRail())
          .getByRole('button', { name: new RegExp(`^${name}`) })
          .getAttribute('aria-pressed'),
      ),
    ).toEqual(['true', 'true']);
    expect(
      Array.from(document.querySelectorAll('[data-dock-pane]')).map((pane) =>
        pane.getAttribute('data-dock-pane'),
      ),
    ).toEqual(['terminal', 'browser']);

    await pressTool({ name: 'Terminal' });
    expect(dockKind()).toBe('browser');

    await pressTool({ name: 'Browser' });
    expect(dockKind()).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Tools' })).not.toBeNull();
  });

  it('keeps the detail panel and the dock open together, the panel on the left of the dock', async () => {
    await journey.mount({ name: 'panel-frame-detail-terminal' });

    const side = journey.partOf({ selector: '[aria-label="Side panel"]' });
    const detail = side.querySelector('[data-container="detail"]');
    const drawer = side.querySelector('[data-container="drawer"]');
    expect(detail?.querySelector('[data-detail-card]')).not.toBeNull();
    expect(drawer?.querySelector('[data-drawer-card]')).not.toBeNull();
    expect(
      detail !== null &&
        drawer !== null &&
        (detail.compareDocumentPosition(drawer) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    ).toBe(true);
  });
});

describe('journey: the browser dock under app zoom 125 percent', () => {
  const SESSION_ID = nextSessionId();
  const TAB: BrowserTab = {
    id: 'tab-checkout',
    sessionId: SESSION_ID,
    projectId: null,
    url: 'http://localhost:5173/checkout',
    title: 'Checkout',
    position: 0,
    createdAt: 1,
    updatedAt: 1,
  };

  type RectParams = {
    readonly x: number;
    readonly width: number;
  };

  const placeCalls = (): ReadonlyArray<unknown> =>
    storySpies.tauriInvoke.mock.calls
      .filter(([command]) => command === 'browser_tab_place')
      .map(([, payload]) => payload);

  const dockViewAt = ({ x, width }: RectParams): HTMLDivElement => {
    const view = document.createElement('div');
    Object.defineProperty(view, 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(x, 64, width, 400),
    });
    Object.defineProperty(view, 'checkVisibility', { configurable: true, value: () => true });
    document.body.append(view);
    return view;
  };

  it('places the page in window points on the dock card to the right of the tools rail', async () => {
    await journey.mount({ name: 'panel-frame-browser' });
    expect(dockKind()).toBe('browser');
    appliedZoom.write({ factor: 1.25 });
    journey.store().setState({
      browserSessionTabs: { [SESSION_ID]: [TAB] },
      browserLiveTabs: { [SESSION_ID]: { [TAB.id]: 'live-1' } },
    });
    const railRight = 48;
    const view = dockViewAt({ x: 800 + railRight, width: 480 });

    const { unmount } = renderHook(() =>
      useNativePlacement({
        sessionId: SESSION_ID,
        frame: { current: view },
        view: { current: view },
        tab: TAB,
        attempt: 0,
        maxWidth: null,
        onError: () => undefined,
      }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });

    expect(placeCalls().at(-1)).toEqual({
      args: { tabId: 'live-1', bounds: { x: 1060, y: 80, width: 600, height: 500 } },
    });
    unmount();
    view.remove();
    appliedZoom.write({ factor: 1 });
  });
});
