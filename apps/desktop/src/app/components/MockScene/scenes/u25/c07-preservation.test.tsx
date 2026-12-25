// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ComponentType } from 'react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { startRunEventName } from '../../../../../features/session/startRun/startRunEventName';
import { U24_AUTO_CHAT_SCENES } from '../u24/auto-chat';
import { U25_C07_AUTO_SCENES } from './c07-auto';

const WAIT = { timeout: 15_000 };

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

type MountParams = {
  readonly Scene: ComponentType | undefined;
};

const mount = ({ Scene }: MountParams): void => {
  if (Scene === undefined) {
    throw new Error('no scene');
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('Auto: every capability keeps a home in Auto', () => {
  it('Start Auto from the Start a run field on the Runs page, with the Limit chip', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-start'] });

    const start = await screen.findByRole('region', { name: 'Start a run' }, WAIT);
    expect(within(start).getByRole('textbox', { name: 'Start a run' })).toBeDefined();
    within(start).getByRole('button', { name: /Limit.*\$5\.00/ });
    expect(screen.queryByText(/Spend cap/)).toBeNull();
  });

  it('Spent, Reserved, Left: the chip of the message box says spent of the limit, its popover the rest', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-working'] });

    fireEvent.click(await screen.findByRole('button', { name: /^Spent .* of \$10\.00/ }, WAIT));
    const popover = await screen.findByRole('dialog', { name: 'Spend' });
    within(popover).getByRole('form', { name: 'Change limit' });
    expect(within(popover).getByText('Spent so far')).toBeDefined();
    expect(within(popover).getAllByText('$0.27 of $10.00').length).toBeGreaterThan(0);
    expect(within(popover).getByText('Reserved for the running turn')).toBeDefined();
    expect(within(popover).getByText('$4.50')).toBeDefined();
    expect(within(popover).getByText('Turns')).toBeDefined();
  });

  it('Delegation task and model, no reasons and no Reserved up to: the child page head', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-child'] });

    const head = await screen.findByRole('heading', { level: 1 }, WAIT);
    await waitFor(
      () =>
        expect(head.textContent).toContain(
          'Post one credit per retry in postCredit and applyCredit',
        ),
      WAIT,
    );
    expect(screen.queryByRole('region', { name: 'The task' })).toBeNull();
    expect(screen.queryByText(/^Why the Lead chose/)).toBeNull();
    expect(screen.queryByText(/Reserved up to/)).toBeNull();
  });

  it('Delegation result and Back to the Lead: the end of the child page', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-child-done'] });

    expect(await screen.findByRole('button', { name: 'Back to the Lead' }, WAIT)).toBeDefined();
    expect(screen.getByText('Not checked: timed out')).toBeDefined();
  });

  it('Auto phase words and the one Stop: the row of the agent and the message box', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-working'] });

    const row = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-agents-row][data-state="running"]');
      expect(found?.textContent).toContain('Implementer');
      return found;
    }, WAIT);
    if (row === null) {
      throw new Error('no running row');
    }
    const dock = document.querySelector<HTMLElement>('[data-dock-live]');
    expect(dock?.textContent ?? '').not.toContain('Implementer');
    expect(document.querySelector('[data-auto-live-row]')).toBeNull();
    const stop = await screen.findByRole('button', { name: 'Stop run' }, WAIT);
    expect(dock?.contains(stop)).toBe(true);
    expect(screen.queryByRole('button', { name: 'Change approach' })).toBeNull();
  });

  it('Composer placeholder by state: Message Lead while the Lead waits', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-working'] });

    expect(await screen.findByPlaceholderText('Message Lead', undefined, WAIT)).toBeDefined();
  });

  it('Revision line: the same producer line says Revising v2', async () => {
    mount({ Scene: U24_AUTO_CHAT_SCENES['auto-chat-revising'] });

    expect(await screen.findByText('Revising v2', undefined, WAIT)).toBeDefined();
  });

  it('Confirm a revise: the Next step card with Not now as its last row', async () => {
    mount({ Scene: U24_AUTO_CHAT_SCENES['auto-chat-confirm'] });

    const card = await screen.findByRole('group', { name: 'What comes next?' }, WAIT);
    expect(
      within(card).getAllByText('Revise Retry-safe credit retries to v2').length,
    ).toBeGreaterThan(0);
    within(card).getByRole('radio', { name: 'Not now' });
  });

  it('Auto plan approval: the chat asks with the approve label and keeps the plan one click away', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-plan'] });

    const card = await screen.findByRole('group', { name: 'Approve the plan?' }, WAIT);
    within(card).getByRole('button', { name: 'Approve and build' });
    fireEvent.click(within(card).getByRole('button', { name: 'Read the plan' }));
    expect(await screen.findAllByText('Approve and build', undefined, WAIT)).not.toHaveLength(0);
  });

  it('Child page notice: the head holds the task, the back button names the Lead', async () => {
    mount({ Scene: U25_C07_AUTO_SCENES['c07-auto-child'] });

    const head = await screen.findByRole('heading', { level: 1 }, WAIT);
    await waitFor(
      () =>
        expect(head.textContent).toContain(
          'Post one credit per retry in postCredit and applyCredit',
        ),
      WAIT,
    );
    expect(screen.queryByRole('region', { name: 'The task' })).toBeNull();
    expect(screen.queryByText('Open the Lead')).toBeNull();
    const row = document.querySelector<HTMLElement>('[data-session-head]');
    expect(row?.querySelector('[data-slot="back"]')?.textContent).toBe('Back to Lead');
  });
});
