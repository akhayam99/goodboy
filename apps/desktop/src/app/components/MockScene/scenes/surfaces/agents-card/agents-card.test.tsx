// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { AGENTS_CARD_SCENES } from './agents-card';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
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
  document.documentElement.removeAttribute('data-theme');
});

type MountParams = {
  readonly id: keyof typeof AGENTS_CARD_SCENES;
};

const mount = ({ id }: MountParams) => {
  const Scene = AGENTS_CARD_SCENES[id];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

type ContainerParams = {
  readonly container: HTMLElement;
};

const rowsOf = ({ container }: ContainerParams) => container.querySelectorAll('[data-agents-row]');

const THEMES = ['dark', 'light'] as const;

describe('the agents card scenes', () => {
  it('registers the fourteen scenes for the capture, each in dark and light', () => {
    expect(Object.keys(AGENTS_CARD_SCENES)).toHaveLength(14);
    for (const [id, Scene] of Object.entries(AGENTS_CARD_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
      expect(THEMES.some((theme) => id.endsWith(`-${theme}`))).toBe(true);
    }
  });

  it.each(THEMES)('draws the running and finished cards in %s', async (theme) => {
    const { container } = mount({ id: `agents-card-3-running-${theme}` });

    await screen.findByText('1 of 3 done', undefined, WAIT);
    expect(document.documentElement.getAttribute('data-theme')).toBe(
      theme === 'light' ? 'light' : null,
    );
    expect(rowsOf({ container })).toHaveLength(3);
  });

  it.each([
    ['agents-card-1-running-dark', 1, '0 of 1 done'],
    ['agents-card-3-running-light', 3, '1 of 3 done'],
    ['agents-card-10-running-dark', 10, '4 of 10 done'],
    ['agents-card-1-finished-light', 1, '1 of 1 done'],
    ['agents-card-3-finished-dark', 3, '3 of 3 done'],
  ] as const)('draws %s as one card with %i rows', async (id, count, progress) => {
    const { container } = mount({ id });

    await screen.findByText(progress, undefined, WAIT);
    expect(screen.getAllByRole('group', { name: 'Build' })).toHaveLength(1);
    expect(rowsOf({ container })).toHaveLength(count);
  });

  it('folds the nine finished agents of the settled ten and keeps the failed one open', async () => {
    const { container } = mount({ id: 'agents-card-10-finished-dark' });

    await screen.findByText('9 of 10 done', undefined, WAIT);
    expect(rowsOf({ container })).toHaveLength(1);
    expect(rowsOf({ container })[0]?.getAttribute('data-state')).toBe('failed');
    expect(screen.queryByText(/^Failed: github\.com not reachable/)).not.toBeNull();
    screen.getByRole('button', { name: 'Show 9 finished' });
  });

  it.each(THEMES)(
    'draws the pushed rows on the card edge and no empty model line in %s',
    async (theme) => {
      const { container } = mount({ id: `agents-card-pushed-${theme}` });

      await screen.findByText('Pushed ak/ledger-export at 460f4c2', undefined, WAIT);
      expect(screen.queryByText('Pushed ak/notify-relay-retry at a2440c4')).not.toBeNull();
      const pushed = container.querySelector('[data-publish-run] [data-publish-mark]');
      expect(pushed?.closest('[data-card-inset]')).not.toBeNull();
      expect(pushed?.hasAttribute('data-card-mark-cell')).toBe(true);
      const footers = container.querySelectorAll('button[aria-label="Turn detail"]');
      expect(footers).toHaveLength(2);
    },
  );

  it('shows the amber ask on the running three', async () => {
    const { container } = mount({ id: 'agents-card-3-running-dark' });

    await screen.findByText('1 of 3 done', undefined, WAIT);
    expect(container.querySelector('[data-agents-row][data-state="needsYou"]')).not.toBeNull();
    expect(container.querySelector('[data-segment="running"]')).not.toBeNull();
  });

  it('hues each strip segment by role and fills the running ones to their share', async () => {
    const { container } = mount({ id: 'agents-card-3-running-dark' });

    await screen.findByText('1 of 3 done', undefined, WAIT);
    const roles = [...container.querySelectorAll('[data-segment]')].map((node) =>
      node.getAttribute('data-role'),
    );
    expect(roles).toEqual(['implementer', 'tester', 'ci-fixer']);
    const running = container.querySelector('[data-segment="running"]');
    expect(running?.getAttribute('data-hue')).toBe('tester');
    expect(running?.querySelector('[data-segment-base]')?.getAttribute('data-translucent')).toBe(
      'true',
    );
  });

  it('names the provider and model of each row, from the run record', async () => {
    const { container } = mount({ id: 'agents-card-3-running-dark' });

    await screen.findByText('1 of 3 done', undefined, WAIT);
    const models = [...container.querySelectorAll('[data-agents-model]')].map(
      (node) => node.textContent,
    );
    expect(models).toEqual(['Codex · GPT-5.5', 'Claude · Sonnet 5.5', 'Codex · GPT-5.5']);
  });

  it('shows the provider alone for a record with no model', async () => {
    const { container } = mount({ id: 'agents-card-10-running-light' });

    await screen.findByText('4 of 10 done', undefined, WAIT);
    const models = new Set(
      [...container.querySelectorAll('[data-agents-model]')].map((node) => node.textContent),
    );
    expect(models.has('Claude')).toBe(true);
    expect(models.has('Claude · Opus 5.5')).toBe(true);
  });

  it('shows a cost on each row that has spent', async () => {
    const { container } = mount({ id: 'agents-card-3-finished-light' });

    await screen.findByText('3 of 3 done', undefined, WAIT);
    const costs = [...container.querySelectorAll('[data-agents-cost]')].map(
      (node) => node.textContent,
    );
    expect(costs).toEqual(['$0.42', '$0.31', '$0.12']);
  });

  it('shows the final time of a finished agent', async () => {
    const { container } = mount({ id: 'agents-card-1-finished-dark' });

    await screen.findByText('1 of 1 done', undefined, WAIT);
    const clock = container.querySelector('[data-agents-row] [data-delegation-clock]');
    expect(clock?.textContent).toBe('1m 14s');
  });

  it('shows the expected time next to the clock of a running agent', async () => {
    const { container } = mount({ id: 'agents-card-1-running-dark' });

    await screen.findByText('0 of 1 done', undefined, WAIT);
    const clock = container.querySelector('[data-agents-row] [data-delegation-clock]');
    expect(clock?.textContent).toMatch(/ of ≈? ?\d/);
  });

  it('folds the short Lead messages into one line and keeps the last one in the chat', async () => {
    mount({ id: 'agents-card-3-finished-dark' });

    await screen.findByText('3 of 3 done', undefined, WAIT);
    const lead = screen.getByTestId('card-lead');
    expect(within(lead).queryByText('+2')).not.toBeNull();
    expect(screen.queryByText(/^Fixed\. The totals now round once/)).not.toBeNull();

    fireEvent.click(within(lead).getByRole('button'));

    expect(screen.queryByText('Waiting on the first results.')).not.toBeNull();
  });
});
