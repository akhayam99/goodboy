// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../../test/queueOnlyInvoke';
import { dockPlanOf } from '../../../../../features/auto/dockPlanOf';
import { planApprovalInViewOf } from '../../../../../features/auto/chat/planApprovalInViewOf';
import { AUTO_PLAN_ID, AUTO_SESSION } from '../u24/autoSceneSeed';
import { U25_C07_AUTO_SCENES } from './c07-auto';
import type { StoryStore } from '../../../../../store/storyHarness';

const WAIT = { timeout: 15_000 };
const APPROVE = 'Approve and build';
const FAILED = 'Plan 2 failed. Try again?';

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

type MountParams = {
  readonly id: 'c07-auto-plan-replanning' | 'c07-auto-plan-failed' | 'c07-auto-plan-v2';
};

const mount = ({ id }: MountParams): void => {
  const Scene = U25_C07_AUTO_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the plan in the chat follows what happens to it', () => {
  it('puts plan 1 on hold while a new Planner runs, with no Approve for the old plan', async () => {
    mount({ id: 'c07-auto-plan-replanning' });

    await screen.findByText(/The Planner works on plan 2/, undefined, WAIT);
    expect(document.querySelector('[data-decision-line^="plan:"]')?.textContent).toContain(
      'Plan 1 is on hold. The Planner works on plan 2',
    );
    expect(screen.queryByRole('button', { name: APPROVE })).toBeNull();
    expect(screen.getByRole('textbox').getAttribute('placeholder')).toBe('Message the Lead');
  });

  it('says plan 2 failed with the reason, Retry and Keep plan 1', async () => {
    mount({ id: 'c07-auto-plan-failed' });

    const card = within(await screen.findByRole('group', { name: FAILED }, WAIT));
    card.getByText('Its new version lost the structure of the plan.');
    expect(card.getAllByRole('button').map((button) => button.textContent)).toEqual([
      expect.stringContaining('Retry plan 2'),
      'Keep plan 1',
      'Read the plan',
    ]);
    expect(screen.queryByRole('button', { name: APPROVE })).toBeNull();
  });

  it('Retry plan 2 continues the Planner that failed', async () => {
    mount({ id: 'c07-auto-plan-failed' });
    const card = within(await screen.findByRole('group', { name: FAILED }, WAIT));
    const continueStoppedAgent = vi.fn(async () => undefined);
    act(() => {
      store.setState({ continueStoppedAgent });
    });

    fireEvent.click(card.getByRole('button', { name: 'Retry plan 2' }));

    await waitFor(() =>
      expect(continueStoppedAgent).toHaveBeenCalledWith({
        sessionId: AUTO_SESSION.id,
        agentId: 'mock-auto-replanner',
      }),
    );
  });

  it('asks for plan v2 once it is written, and marks v1 superseded in every window', async () => {
    mount({ id: 'c07-auto-plan-v2' });

    const card = within(await screen.findByRole('group', { name: 'Approve plan 2?' }, WAIT));
    expect(card.getByRole('button', { name: APPROVE }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('textbox').getAttribute('placeholder')).toBe(
      'Message the Lead, or say what to change',
    );

    const view = store.getState().autoTreeViews[AUTO_SESSION.id]?.[0];
    const first = view?.artifacts.find((row) => row.artifact.artifactId === AUTO_PLAN_ID);
    expect(view === undefined ? null : dockPlanOf({ view })?.version).toBe(2);
    expect(
      view === undefined || first === undefined ? null : planApprovalInViewOf({ view, row: first }),
    ).toMatchObject({ state: 'superseded', word: 'Superseded' });
  });
});
