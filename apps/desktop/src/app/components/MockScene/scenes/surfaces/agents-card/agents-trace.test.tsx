// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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
import { AGENTS_TRACE_SCENES } from './agents-trace';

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
  readonly id: keyof typeof AGENTS_TRACE_SCENES;
};

const mount = ({ id }: MountParams) => {
  const Scene = AGENTS_TRACE_SCENES[id];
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

describe('the agents trace scenes', () => {
  it('registers twenty-two scenes, each in dark and light', () => {
    expect(Object.keys(AGENTS_TRACE_SCENES)).toHaveLength(22);
    for (const [id, Scene] of Object.entries(AGENTS_TRACE_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
      expect(THEMES.some((theme) => id.endsWith(`-${theme}`))).toBe(true);
    }
  });

  it.each([
    ['agents-trace-1-running-dark', 1],
    ['agents-trace-3-running-light', 3],
    ['agents-trace-10-running-dark', 5],
    ['agents-trace-3-finished-dark', 3],
  ] as const)('draws %s as one block with %i agent rows', async (id, count) => {
    const { container } = mount({ id });

    await screen.findByRole('region', { name: /Chain|Plan v1/ }, WAIT);
    expect(rowsOf({ container })).toHaveLength(count);
  });

  it('draws the owner case as one card, with no handoff line repeating the result', async () => {
    const { container } = mount({ id: 'agents-trace-owner-dark' });

    await screen.findByRole('region', { name: 'Plan v1' }, WAIT);
    const scout = container.querySelector('[data-agents-row][data-state="done"]');
    const implementer = container.querySelector('[data-agents-row][data-state="running"]');
    expect(scout?.textContent).toContain(
      'Rounding happens in three places, all reached from totals.ts.',
    );
    expect(scout?.textContent).not.toContain('packages/ledger-core');
    expect(container.querySelector('[data-trace-planned="21"]')).not.toBeNull();
    expect(container.querySelector('[data-trace-incoming]')).toBeNull();
    screen.getByRole('button', { name: /Open report Rounding map/ });
    const artifact = container.querySelector('[data-artifact-row]');
    expect(artifact?.querySelector('p')).toBeNull();
    expect(
      container.querySelectorAll('[data-agent-frame] [data-agent-fact]').length,
    ).toBeGreaterThan(0);
    const planned = container.querySelector('[data-trace-planned="21"] [data-agent-node]');
    expect(planned?.querySelector('svg')).not.toBeNull();
  });

  it.each([
    'lead-transcript-narrow-dark',
    'lead-transcript-narrow-light',
    'lead-transcript-wide-dark',
    'lead-transcript-wide-light',
  ] as const)(
    'draws %s as a Lead chat with trace, sent work, edit row, tool rows and the strip',
    async (id) => {
      const { container } = mount({ id });

      await screen.findByRole('region', { name: /Chain|Plan v1/ }, WAIT);
      screen.getByText('Sent more work to');
      expect(container.querySelector('[data-lead-edit]')).not.toBeNull();
      expect(container.querySelector('[data-sent-work]')).not.toBeNull();
      expect(container.querySelector('[data-auto-live-row]')?.textContent).toMatch(/^Waiting for /);
      expect(container.querySelector('[data-dock-live]')?.textContent ?? '').not.toMatch(
        /Waiting for/,
      );
      expect(container.querySelectorAll('[data-agent-node]')).toHaveLength(3);
    },
  );

  it.each([
    ['agents-trace-failed-dark', 'failed'],
    ['agents-trace-failed-light', 'failed'],
    ['agents-trace-asking-dark', 'needsYou'],
    ['agents-trace-asking-light', 'needsYou'],
  ] as const)('draws %s with a %s node and its state in words', async (id, state) => {
    const { container } = mount({ id });

    await screen.findByRole('region', { name: /Chain|Plan v1/ }, WAIT);
    expect(container.querySelector(`[data-agent-node="${state}"]`)).not.toBeNull();
    expect(container.querySelector(`[data-agents-state="${state}"]`)?.textContent).not.toBe('');
  });
});
