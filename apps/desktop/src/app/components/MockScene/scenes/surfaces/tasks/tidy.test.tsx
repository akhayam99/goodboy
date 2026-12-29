// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { TASKS_TIDY_SCENES } from './tidy';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  installFakeResizeObserver();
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
  localStorage.clear();
});

type MountParams = {
  readonly id: string;
};

const mount = async ({ id }: MountParams): Promise<void> => {
  const Scene = TASKS_TIDY_SCENES[id];
  if (Scene === undefined) {
    throw new Error(`no scene ${id}`);
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await waitFor(() => expect(screen.queryByRole('heading', { level: 1 })).not.toBeNull(), WAIT);
};

const headings = (): ReadonlyArray<string> =>
  screen.queryAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

const rows = (): number => document.querySelectorAll('[data-row-key]').length;

describe('the tidy task scenes', () => {
  it.each([
    ['tasks-tidy', ['For you', 'Others in your projects', 'No change in 60 days']],
    ['tasks-tidy-nothing-old', ['For you', 'Others in your projects']],
    ['tasks-tidy-all-old', ['No change in 60 days']],
    [
      'tasks-tidy-failed',
      ["Didn't load", 'For you', 'Others in your projects', 'No change in 60 days'],
    ],
  ])('draws only the groups that hold something (%s)', async (id, expected) => {
    await mount({ id });

    expect(headings()).toEqual(expected);
  });

  it('opens and closes the line of old tasks, and its count is its rows', async () => {
    await mount({ id: 'tasks-tidy' });
    const closed = rows();
    const line = screen.getByRole('heading', { name: 'No change in 60 days' }).parentElement;
    const count = Number(line?.querySelector('[data-list-grid-count]')?.textContent);

    fireEvent.click(screen.getByRole('button', { name: /^Show$/ }));
    expect(rows()).toBe(closed + count);

    fireEvent.click(screen.getByRole('button', { name: /^Hide$/ }));
    expect(rows()).toBe(closed);
  });

  it('leaves out the priority column when no task has one', async () => {
    await mount({ id: 'tasks-tidy-no-priority' });

    expect(rows()).toBeGreaterThan(0);
    expect(document.querySelector('[data-list-grid-cell="priority"]')).toBeNull();
  });
});
