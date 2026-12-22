// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../registry';
import { U49_DOCK_DRAG_SCENES } from './dock-drag';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('the dock drag scenes', () => {
  it('registers every scene with the mock scene registry', () => {
    for (const name of Object.keys(U49_DOCK_DRAG_SCENES)) {
      expect(MOCK_SCENES[name], name).toBeDefined();
    }
  });

  it('heads a merged cell once: one title, one close per tab, whichever tab is shown', async () => {
    const Scene = U49_DOCK_DRAG_SCENES['dock-merged-tabs'];
    if (Scene === undefined) {
      throw new Error('the merged tabs scene is registered');
    }
    const { container } = render(<Scene />);

    await waitFor(() =>
      expect(container.querySelector('[data-dock-tab-count="2"]')).not.toBeNull(),
    );
    await waitFor(() => {
      expect(container.querySelector('[data-drawer-main]')).not.toBeNull();
      expect(container.querySelectorAll('[data-dock-pane]')).toHaveLength(2);
    });

    const cellOf = () => container.querySelector('[data-dock-tab-count="2"]');
    const expectOneHead = ({ shown }: { readonly shown: string }) => {
      const cell = cellOf();
      const tabs = Array.from(cell?.querySelectorAll('[role="tab"]') ?? []);
      expect(tabs.map((tab) => tab.textContent)).toEqual(['Monitoring', 'Browser']);
      expect(cell?.querySelectorAll('[data-drawer-header] h2')).toHaveLength(0);
      expect(cell?.querySelectorAll('[data-drawer-header]')).toHaveLength(1);
      expect(cell?.querySelectorAll('[aria-label="Close"]')).toHaveLength(0);
      expect(cell?.querySelectorAll('[aria-label^="Close "]')).toHaveLength(2);
      expect(cell?.querySelectorAll('[data-dock-grip], [data-dock-drag-source]')).toHaveLength(1);
      expect(
        Array.from(cell?.querySelectorAll('[role="tab"], [data-drawer-header] h2') ?? []).filter(
          (node) => node.textContent === shown,
        ),
      ).toHaveLength(1);
    };

    await waitFor(() => expectOneHead({ shown: 'Monitoring' }));

    const browserTab = Array.from(cellOf()?.querySelectorAll('[role="tab"]') ?? []).find(
      (tab) => tab.textContent === 'Browser',
    );
    if (browserTab === undefined) {
      throw new Error('the Browser tab is drawn');
    }
    fireEvent.click(browserTab);
    await waitFor(() =>
      expect(container.querySelector('[data-dock-focus="browser"]')).not.toBeNull(),
    );
    await waitFor(() => expectOneHead({ shown: 'Browser' }));
  });

  it('shows the armed frame of the moved panel in a live scene', async () => {
    const Scene = U49_DOCK_DRAG_SCENES['dock-pair-live'];
    if (Scene === undefined) {
      throw new Error('the live pair scene is registered');
    }
    const { container } = render(<Scene />);

    await waitFor(() =>
      expect(
        container.querySelector('[data-dock-pane="terminal"][data-dock-landed]'),
      ).not.toBeNull(),
    );
    expect(container.querySelectorAll('[data-dock-landed]')).toHaveLength(1);
  });

  it('shows the armed frame of the foot cell in the live foot scene, dark and light', async () => {
    for (const name of ['dock-foot-live', 'dock-foot-live-light']) {
      const Scene = U49_DOCK_DRAG_SCENES[name];
      if (Scene === undefined) {
        throw new Error(`the ${name} scene is registered`);
      }
      const { container, unmount } = render(<Scene />);

      await waitFor(() =>
        expect(
          container.querySelector('[data-dock-bottom-pane="monitoring"][data-dock-landed]'),
        ).not.toBeNull(),
      );
      expect(container.querySelector('[data-dock-pane="terminal"]')).not.toBeNull();
      unmount();
    }
  });

  it('shows the last foot cell armed with no dock around it', async () => {
    const Scene = U49_DOCK_DRAG_SCENES['dock-foot-live-last'];
    if (Scene === undefined) {
      throw new Error('the last foot scene is registered');
    }
    const { container } = render(<Scene />);

    await waitFor(() =>
      expect(
        container.querySelector('[data-dock-bottom-pane="monitoring"][data-dock-landed]'),
      ).not.toBeNull(),
    );
    expect(container.querySelector('[data-dock-pane]')).toBeNull();
  });

  it('shows the maximized terminal alone in the dock', async () => {
    const Scene = U49_DOCK_DRAG_SCENES['dock-live-maximize'];
    if (Scene === undefined) {
      throw new Error('the maximize scene is registered');
    }
    const { container } = render(<Scene />);

    await waitFor(() =>
      expect(container.querySelector('[data-dock-pane="terminal"]')).not.toBeNull(),
    );
    expect(container.querySelector('[data-dock-pane="monitoring"]')).toBeNull();
  });
});
