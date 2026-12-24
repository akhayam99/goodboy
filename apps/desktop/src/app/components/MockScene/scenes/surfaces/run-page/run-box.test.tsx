// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { RUN_BOX_SCENES } from './run-box';

const SETTLE_MS = 2_000;

type SceneName = keyof typeof RUN_BOX_SCENES;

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

const mount = async ({ name }: MountParams): Promise<HTMLElement> => {
  const Scene = RUN_BOX_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
  const box = document.querySelector<HTMLElement>('[data-drop-composer]');
  if (box === null) {
    throw new Error('no message box');
  }
  return box;
};

const ROWS: ReadonlyArray<{
  readonly name: SceneName;
  readonly chip: string;
  readonly stops: number;
  readonly notice: RegExp | null;
}> = [
  { name: 'run-box-idle', chip: 'Spent $2.36 of $50.00', stops: 0, notice: null },
  { name: 'run-box-no-limit', chip: 'Spent $2.36', stops: 0, notice: null },
  { name: 'run-box-running', chip: 'Spent $2.36 of $50.00', stops: 1, notice: null },
  {
    name: 'run-box-near',
    chip: 'Spent $46.10 of $50.00',
    stops: 1,
    notice: /^\$3\.90 left of \$50\.00$/,
  },
  {
    name: 'run-box-limit',
    chip: 'Spent $50.00 of $50.00',
    stops: 1,
    notice: /^Paused at the \$50\.00 limit/,
  },
];

describe('the message box of a run', () => {
  it.each(ROWS)('$name: one chip, the right Stop count and row', async (row) => {
    const box = await mount({ name: row.name });

    expect(screen.getAllByRole('button', { name: /^Spent / })).toHaveLength(1);
    within(box).getByRole('button', { name: row.chip });
    const stops = screen.queryAllByRole('button', { name: /^Stop/ });
    expect(stops).toHaveLength(row.stops);
    expect(stops.every((stop) => box.contains(stop))).toBe(true);
    const notice = box.querySelector<HTMLElement>('[data-lead-budget]');
    if (row.notice === null) {
      expect(notice).toBeNull();
      return;
    }
    if (notice === null) {
      throw new Error('no budget row');
    }
    expect(within(notice).getByRole('status').textContent).toMatch(row.notice);
    within(notice).getByRole('button', { name: 'Raise to $75.00' });
  });

  it('names one model in the head and in the box', async () => {
    const box = await mount({ name: 'run-box-running' });

    expect(document.querySelector('[data-head-model]')?.textContent).toBe('Opus 5.5');
    expect(box.textContent).toContain('Opus 5.5');
  });

  it('puts the notice on one row and the plan, the notes and Stop on the next', async () => {
    const box = await mount({ name: 'run-box-limit-420' });

    const live = box.querySelector<HTMLElement>('[data-dock-live]');
    if (live === null) {
      throw new Error('no stop row');
    }
    const labels = within(live)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(labels).toEqual(['Open plan', 'See notes', 'Stop run']);
    const notices = [...box.querySelectorAll('[data-lead-budget]')];
    expect(notices).toHaveLength(1);
    expect(notices.some((notice) => live.contains(notice))).toBe(false);
  });

  it('draws a skeleton and no amount until the spend is read', async () => {
    const box = await mount({ name: 'run-box-not-read' });
    const toolbar = box.querySelector<HTMLElement>('[data-composer-toolbar]');
    if (toolbar === null) {
      throw new Error('no toolbar');
    }

    within(toolbar).getByRole('status', { name: 'Reading' });
    expect(toolbar.textContent).not.toContain('$');
  });
});
