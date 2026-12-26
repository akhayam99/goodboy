// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { RUN_PAGE_SCENES } from './run-page';

const SETTLE_MS = 2_000;

type MountParams = {
  readonly name: keyof typeof RUN_PAGE_SCENES;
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clearSceneInvoke();
});

const mount = async ({ name }: MountParams): Promise<HTMLElement> => {
  const Scene = RUN_PAGE_SCENES[name];
  const { container } = render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
  return container;
};

type PartParams = {
  readonly root: Element;
  readonly selector: string;
};

const partOf = ({ root, selector }: PartParams): HTMLElement => {
  const part = root.querySelector<HTMLElement>(selector);
  if (part === null) {
    throw new Error(`no ${selector}`);
  }
  return part;
};

describe('the run page scenes', () => {
  it('run-page-plan draws one page head: the back button and the run name, with the spend in the message box', async () => {
    const container = await mount({ name: 'run-page-plan' });
    const head = partOf({ root: container, selector: '[data-session-head]' });

    expect(head.getAttribute('data-head-nav')).toBe('page');
    const shownHeaders = [...container.querySelectorAll('[data-page-header]')].filter(
      (header) => header.closest('[inert]') === null,
    );
    expect(shownHeaders).toHaveLength(0);
    const titles = [...container.querySelectorAll('h1')].filter(
      (title) => title.closest('[inert]') === null,
    );
    expect(titles).toHaveLength(1);
    expect(titles[0]?.textContent).toMatch(/^Why does the ledger retry post a second credit/);
    const page = partOf({ root: head, selector: '[data-session-head-page]' });
    expect(page.contains(titles[0] ?? page)).toBe(true);
    expect(within(head).queryByRole('button', { name: /^Limit: / })).toBeNull();
    expect(within(head).queryByRole('button', { name: /^Spent / })).toBeNull();
    const spend = screen.getByRole('button', { name: /^Spent / });
    expect(spend.closest('[data-composer-toolbar]')).not.toBeNull();
    expect(screen.queryAllByRole('button', { name: /^Limit: / })).toHaveLength(0);
    expect(head.querySelectorAll('[data-slot="back"]')).toHaveLength(1);
    expect(head.querySelector('[data-session-head-meta]')).toBeNull();
    expect(container.querySelectorAll('[data-glance]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-agent-settings]')).toHaveLength(0);
  });

  it('run-head-menu opens the level as one menu from the composer, with nothing under the head row', async () => {
    const container = await mount({ name: 'run-head-menu' });
    const chip = screen.getByRole('button', { name: /^Initiative level \d/ });

    expect(chip.closest('[data-composer-toolbar]')).not.toBeNull();
    if (chip.getAttribute('aria-expanded') !== 'true') {
      fireEvent.click(chip);
    }
    expect(chip.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('dialog', { name: 'Initiative level' });
    expect(within(menu).getAllByRole('button', { pressed: true })).toHaveLength(1);
    expect(container.querySelector('[data-session-head-meta]')).toBeNull();
  });

  it('run-page-many draws the chat alone, with no Agents rail and nothing in the left slot', async () => {
    const container = await mount({ name: 'run-page-many' });

    expect(screen.queryByRole('complementary', { name: 'Agents' })).toBeNull();
    expect(container.querySelector('[data-run-agents-rail]')).toBeNull();
    expect(partOf({ root: container, selector: '[data-session-lead]' }).childElementCount).toBe(0);
    expect(partOf({ root: container, selector: '[data-session-aside]' }).childElementCount).toBe(0);
  });

  it('run-page-plan says the state of a one agent plan card once, on its row', async () => {
    await mount({ name: 'run-page-plan' });

    const card = screen.getByRole('group', { name: 'Plan' });
    expect(card.querySelectorAll('[data-agents-row][data-state="done"]')).toHaveLength(1);
    expect(card.querySelector('[data-agents-group-head]')).toBeNull();
  });

  it('run-page-lead-next lists the choices one per row under a title with no raw id, one primary', async () => {
    const container = await mount({ name: 'run-page-lead-next' });

    const next = screen.getByRole('group', { name: 'What comes next?' });
    expect(next.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
    const list = within(next).getByRole('radiogroup', { name: 'What comes next?' });
    expect(within(list).getAllByRole('radio')).toHaveLength(4);
    expect(within(list).getAllByText('Recommended')).toHaveLength(1);
    within(next).getByRole('button', { name: 'Continue' });
    expect(container.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
    screen.getByPlaceholderText('Message the Lead');
  });

  it('run-page-lead-working tells the approval before the reply it started', async () => {
    const container = await mount({ name: 'run-page-lead-working' });
    const chat = partOf({ root: container, selector: '[data-scroll-content]' }).textContent ?? '';

    expect(chat.indexOf('You approved the plan')).toBeGreaterThan(-1);
    expect(chat.indexOf('You approved the plan')).toBeLessThan(
      chat.indexOf('The Implementer starts now'),
    );
  });

  it('run-page-lead-working keeps the one Stop in the message box and says the state once in the head', async () => {
    const container = await mount({ name: 'run-page-lead-working' });
    const row = partOf({ root: container, selector: '[data-session-head-page]' });

    const stops = screen.getAllByRole('button', { name: /^Stop (?:run|Lead)/ });
    expect(stops).toHaveLength(1);
    expect(stops[0]?.closest('[data-composer-toolbar]')).not.toBeNull();
    expect(row.querySelectorAll('[data-lead-state]')).toHaveLength(1);
    expect(row.textContent).not.toMatch(/Auto/);
    screen.getByPlaceholderText('Message the Lead');
  });
});
