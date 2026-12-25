// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../../test/queueOnlyInvoke';
import { autoGroupOf } from '../../../../../features/auto/autoGroupOf';
import { AUTO_SESSION } from '../u24/autoSceneSeed';
import { U25_C07_AUTO_SCENES } from './c07-auto';
import type { StoryStore } from '../../../../../store/storyHarness';

const WAIT = { timeout: 15_000 };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
    queueOnlyInvoke({ command, args }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const mount = (): void => {
  const Scene = U25_C07_AUTO_SCENES['c07-auto-lead-tidy'];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the Lead tidies its run after a replan', () => {
  it('asks in the chat before it drops the plan, and keeps Approve as the one filled button', async () => {
    mount();

    const card = await screen.findByRole('group', { name: 'Drop the plan?' }, WAIT);
    within(card).getByText('a new plan with everything we said replaces it');
    expect(
      within(card)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Approve and build', 'Drop plan 1', 'Read the plan']);
  });

  it('shows the agent the Lead closed as done with its reason', async () => {
    mount();
    await screen.findByRole('group', { name: 'Drop the plan?' }, WAIT);

    const view = store.getState().autoTreeViews[AUTO_SESSION.id]?.[0];
    const agents = store.getState().sessionPhaseRuns[AUTO_SESSION.id] ?? [];
    const group = view === undefined ? null : autoGroupOf({ view, agents, now: Date.now() });
    expect(group?.children.map((child) => child.reason)).toContain(
      'Closed by the Lead: not needed after the new plan',
    );
  });
});
