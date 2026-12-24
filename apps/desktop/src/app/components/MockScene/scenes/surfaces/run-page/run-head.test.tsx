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
import { RUN_HEAD_SCENES } from './run-head';
import { HEAD_BRANCH, LONG_HEAD_TITLE } from './runHeadSceneOf';

const SETTLE_MS = 2_000;

type SceneName = keyof typeof RUN_HEAD_SCENES;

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
  const Scene = RUN_HEAD_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
  const page = document.querySelector<HTMLElement>('[data-session-head-page]');
  if (page === null) {
    throw new Error('no page head');
  }
  return page;
};

type PartParams = {
  readonly page: HTMLElement;
  readonly selector: string;
};

const partOf = ({ page, selector }: PartParams): HTMLElement => {
  const part = page.querySelector<HTMLElement>(selector);
  if (part === null) {
    throw new Error(`no ${selector}`);
  }
  return part;
};

const NAMES: ReadonlyArray<SceneName> = [
  'run-head-lead-1200',
  'run-head-lead-800',
  'run-head-lead-420',
  'run-head-agent-1200',
  'run-head-agent-800',
  'run-head-agent-420',
  'run-head-long-1200',
  'run-head-long-800',
  'run-head-long-420',
];

describe('the head of a Lead and of an agent', () => {
  it.each(NAMES)('%s is one title row over one line of plain text', async (name) => {
    const page = await mount({ name });

    expect(page.querySelectorAll('[data-slot="pane-title-row"]')).toHaveLength(1);
    const row = partOf({ page, selector: '[data-slot="pane-title-row"]' });
    const title = within(row).getByRole('heading', { level: 1 });
    expect(title.querySelectorAll('[data-truncated-text]')).toHaveLength(1);

    const line = partOf({ page, selector: '[data-slot="pane-meta"]' });
    expect(line.querySelectorAll('button')).toHaveLength(0);
  });

  it.each(NAMES)('%s never drops the state and the model', async (name) => {
    const page = await mount({ name });

    const line = partOf({ page, selector: '[data-slot="pane-meta"]' });
    for (const selector of ['[data-head-state]', '[data-head-model]']) {
      const fact = partOf({ page: line, selector });
      expect(fact.textContent).not.toBe('');
      expect(fact.closest('[data-head-drops]')).toBeNull();
    }
  });

  it('gives up the branch first and the provider last', async () => {
    const page = await mount({ name: 'run-head-agent-1200' });

    const place = partOf({ page, selector: '[data-head-place]' });
    expect(place.getAttribute('data-head-drops')).toBe('first');
    expect(place.textContent).toContain(HEAD_BRANCH);
    const provider = partOf({ page, selector: '[data-head-provider]' });
    expect(provider.getAttribute('data-head-drops')).toBe('third');
    expect(provider.textContent).toMatch(/^ on \S/);
  });

  it('names the agent like its card and keeps every action in the menu', async () => {
    const page = await mount({ name: 'run-head-agent-1200' });

    expect(within(page).getByRole('heading', { level: 1 }).textContent).toMatch(
      /^Implementer 4 · \S/,
    );
    const buttons = within(page).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'More agent actions',
    ]);
    expect(page.textContent).not.toContain('Started by');
  });

  it('ends the line of a Lead with the session, clock after the state, and no provider', async () => {
    const page = await mount({ name: 'run-head-lead-1200' });

    const clock = partOf({ page, selector: '[data-head-clock]' });
    expect(clock.getAttribute('data-head-drops')).toBe('second');
    expect(clock.textContent).not.toBe('');
    expect(page.querySelector('[data-head-provider]')).toBeNull();
    expect(partOf({ page, selector: '[data-head-place]' }).textContent).not.toBe('·');
    expect(within(page).queryByRole('button', { name: 'Switch run' })).toBeNull();
  });

  it.each([
    { name: 'run-head-agent-1200', width: '1200px' },
    { name: 'run-head-agent-800', width: '800px' },
    { name: 'run-head-agent-420', width: '420px' },
  ] as const)('$name narrows the head and the body as one pane', async ({ name, width }) => {
    const page = await mount({ name });

    const pane = document.querySelector<HTMLElement>('[data-scene-pane]');
    expect(pane?.style.width).toBe(width);
    expect(pane?.className).toContain('max-w-full');
    expect(pane?.contains(page)).toBe(true);
    expect(pane?.querySelector('[data-drop-composer]')).not.toBeNull();
  });

  it('keeps a title of 200 characters whole in the page and on one line', async () => {
    const page = await mount({ name: 'run-head-long-420' });

    expect(LONG_HEAD_TITLE.length).toBeGreaterThanOrEqual(200);
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toBe(LONG_HEAD_TITLE);
  });
});
