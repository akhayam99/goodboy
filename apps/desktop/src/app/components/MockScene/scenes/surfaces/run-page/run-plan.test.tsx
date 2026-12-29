// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { RUN_PLAN_SCENES } from './run-plan';

const SETTLE_MS = 2_000;

type SceneName = keyof typeof RUN_PLAN_SCENES;

type MountParams = {
  readonly name: SceneName;
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const mount = async ({ name }: MountParams): Promise<void> => {
  const Scene = RUN_PLAN_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

const ROWS: ReadonlyArray<readonly [SceneName, string]> = [
  ['run-plan-blocked', '0 of 6 done, 1 needs you'],
  ['run-plan-blocked-light', '0 of 6 done, 1 needs you'],
  ['run-plan-blocked-900', '0 of 6 done, 1 needs you'],
  ['run-plan-blocked-900-light', '0 of 6 done, 1 needs you'],
  ['run-plan-blocked-480', '0 of 6 done, 1 needs you'],
  ['run-plan-blocked-480-light', '0 of 6 done, 1 needs you'],
  ['run-plan-failed', '3 of 12 done, 1 failed'],
  ['run-plan-failed-480', '3 of 12 done, 1 failed'],
  ['run-plan-done', '6 of 6 done'],
  ['run-plan-changed', '1 of 4 done'],
];

describe('the plan in the head of a run', () => {
  it.each(ROWS)('%s says %s on the line under the title and in the chat', async (name, count) => {
    await mount({ name });

    const line = document.querySelector('[data-session-head-page] [data-slot="pane-meta"]');
    expect(line?.querySelector('[data-run-steps]')?.textContent).toBe(`Plan, ${count}`);
    expect(line?.querySelectorAll('button')).toHaveLength(0);
    expect(document.querySelector('[data-slot="pane-lead"]')?.childNodes).toHaveLength(0);
    expect(document.querySelector('[data-agents-group-head]')?.textContent).toContain(count);
  });
});
