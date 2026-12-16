// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock(
  '../../../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel',
  () => ({
    LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
  }),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { DOCK_TERMINAL_SPLIT_SCENES } from './dockTerminalSplit';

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

const tabsOf = ({ panel }: { readonly panel: string }): number =>
  document.querySelectorAll(`[data-terminal-panel="${panel}"] [data-terminal-tab]`).length;

describe('the terminal split scenes', () => {
  it('registers every scene, each with a light variant', () => {
    const names = Object.keys(DOCK_TERMINAL_SPLIT_SCENES);

    expect(names.filter((name) => name.endsWith('-light'))).toHaveLength(names.length / 2);
    for (const name of names) {
      expect(MOCK_SCENES[name], name).toBeDefined();
    }
  });

  it('draws two panels, three shells in the first and one in the second', async () => {
    const Scene = DOCK_TERMINAL_SPLIT_SCENES['dock-terminal-split'];
    render(<Scene />);

    await waitFor(() => {
      expect(tabsOf({ panel: 'terminal' })).toBe(3);
      expect(tabsOf({ panel: 'terminal:2' })).toBe(1);
    });
  });

  it('holds a lifted shell over the right edge, with the landing drawn', async () => {
    const Scene = DOCK_TERMINAL_SPLIT_SCENES['dock-terminal-tear'];
    render(<Scene />);

    await waitFor(
      () => {
        expect(tabsOf({ panel: 'terminal' })).toBe(4);
        expect(document.querySelector('[data-drop-mark="landing"]')).not.toBeNull();
      },
      { timeout: 4000 },
    );
  });
});
