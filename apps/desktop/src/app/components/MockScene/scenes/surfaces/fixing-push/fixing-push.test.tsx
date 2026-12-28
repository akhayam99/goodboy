// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type AgentId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import type { BranchTab } from '../../../../../../store/slices/navigation/types';
import type { PushFixOutcome } from '../../../../../../store/slices/history/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { FIX_RUN_MOUNT, SESSION_ID } from '../../resolveSeed';
import { FIXING_PUSH_SCENES } from './fixing-push';
import { FixingPushScene } from './FixingPushScene';
import { PUSH_FIXER_ID, REBASE_FIXER_ID, type FixingPushKind } from './fixingPushSeed';

const TABS: ReadonlyArray<BranchTab> = ['pr', 'files', 'comments', 'checks', 'commits', 'work'];
const MOUNT_ID = FIX_RUN_MOUNT.mountId;
const BLOCKED_AT = brandId<IsoDateTime>({ value: '2026-12-28T09:39:00.000Z' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

type OpenParams = {
  readonly kind: FixingPushKind;
  readonly tab?: BranchTab;
};

const open = async ({ kind, tab = 'comments' }: OpenParams): Promise<void> => {
  render(
    <ToastProvider>
      <FixingPushScene kind={kind} tab={tab} />
    </ToastProvider>,
  );
  await waitFor(() => expect(document.querySelector('[data-branch-pane]')).not.toBeNull());
  await act(async () => undefined);
};

const pushLines = (): ReadonlyArray<HTMLElement> =>
  [...document.querySelectorAll<HTMLElement>('[data-item-work]')].filter(
    (line) =>
      line.closest('[data-fix-run-count]') === null &&
      line.closest('[aria-label="Comments"]') === null,
  );

const lineAt = (index: number): HTMLElement => {
  const line = pushLines()[index];
  if (line === undefined) {
    throw new Error(`No push line ${index}`);
  }
  return line;
};

const wordOf = (line: HTMLElement): string =>
  line.querySelector('[data-item-work-word]')?.textContent ?? '';

const stopSpy = () => {
  const cancelCurrentTurn = vi.fn(async () => undefined);
  act(() => store.setState({ cancelCurrentTurn }));
  return cancelCurrentTurn;
};

const pressStop = (line: HTMLElement): void => {
  fireEvent.click(within(line).getByRole('button', { name: 'Stop' }));
};

type EndParams = {
  readonly agentId: AgentId;
  readonly outcome: Partial<PushFixOutcome>;
};

const endBranchFix = ({ agentId, outcome }: EndParams): void =>
  act(() =>
    store.setState({
      sessionPhaseRuns: { [SESSION_ID]: [] },
      pushFixOutcomes: {
        [MOUNT_ID]: {
          agentId,
          sessionId: SESSION_ID,
          mountId: MOUNT_ID,
          kind: 'pushed',
          reason: null,
          settledAt: 1,
          isClaimed: true,
          followUp: null,
          ...outcome,
        },
      },
    }),
  );

describe('one push fix on the branch page', () => {
  it.each(TABS)('shows once on the %s tab, in the rebase notice', async (tab) => {
    await open({ kind: 'rebase', tab });

    expect(pushLines()).toHaveLength(1);
    expect(lineAt(0).closest('[data-rebase-stop="fixing-push"]')).not.toBeNull();
  });

  it.each(TABS)('shows once on the %s tab when no notice tells it', async (tab) => {
    await open({ kind: 'push', tab });

    expect(pushLines()).toHaveLength(1);
    expect(wordOf(lineAt(0))).toBe('Fixing the push');
  });

  it.each(TABS)('gives two runs two different lines on the %s tab', async (tab) => {
    await open({ kind: 'two', tab });

    expect(pushLines()).toHaveLength(2);
    expect(lineAt(0).closest('[data-rebase-stop]')).not.toBeNull();
    expect(lineAt(1).closest('[data-rebase-stop]')).toBeNull();
    expect(wordOf(lineAt(0))).not.toBe(wordOf(lineAt(1)));
  });

  it('stops the run of the line that was pressed', async () => {
    await open({ kind: 'two' });
    const stop = stopSpy();

    pressStop(lineAt(0));
    expect(stop).toHaveBeenLastCalledWith(SESSION_ID, REBASE_FIXER_ID, 'user');
    pressStop(lineAt(1));
    expect(stop).toHaveBeenLastCalledWith(SESSION_ID, PUSH_FIXER_ID, 'user');
  });
});

describe('the push fix as it moves', () => {
  it('stays in the notice between the start of the agent and its link to the rebase', async () => {
    await open({ kind: 'rebase' });
    const run = store.getState().historyRuns[MOUNT_ID];
    if (run === undefined) {
      throw new Error('No rebase run');
    }
    const { pushFix, ...starting } = run;
    act(() => store.setState({ historyRuns: { [MOUNT_ID]: starting } }));

    expect(pushFix?.agentId).toBe(REBASE_FIXER_ID);
    expect(pushLines()).toHaveLength(1);
    expect(lineAt(0).closest('[data-rebase-stop="push-failed"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Fix with an agent' })).toBeNull();
  });

  it('gives the notice its buttons back when the agent of the rebase was stopped', async () => {
    await open({ kind: 'rebase' });
    await act(async () => {
      store.setState({ sessionPhaseRuns: { [SESSION_ID]: [] } });
      await store
        .getState()
        .settlePushFix({ sessionId: SESSION_ID, agentId: REBASE_FIXER_ID, hasFailed: true });
    });

    expect(pushLines()).toHaveLength(0);
    expect(document.querySelector('[data-rebase-stop="push-failed"]')).not.toBeNull();
    expect(screen.getAllByRole('button', { name: 'Fix with an agent' })).toHaveLength(1);
  });

  it('moves to its own line when the notice is gone while the agent still works', async () => {
    await open({ kind: 'rebase' });
    act(() => store.setState({ historyRuns: {} }));

    expect(pushLines()).toHaveLength(1);
    expect(wordOf(lineAt(0))).toBe('Fixing the push');
  });

  it('waits on the same line while the agent has a question', async () => {
    await open({ kind: 'push' });
    act(() =>
      store.setState({
        agentTurnState: {
          [PUSH_FIXER_ID]: {
            kind: 'blocked',
            runId: brandId<ProviderRunId>({ value: 'run-push-fixer' }),
            blockedAt: BLOCKED_AT,
          },
        },
      }),
    );

    expect(pushLines()).toHaveLength(1);
  });

  it.each([
    { outcome: { kind: 'pushed' as const }, word: 'Pushed' },
    { outcome: { kind: 'agent_stopped' as const }, word: 'Stopped' },
    { outcome: { kind: 'agent_failed' as const, reason: 'Offline.' }, word: 'Failed' },
  ])('ends as one $word line that can be dismissed', async ({ outcome, word }) => {
    await open({ kind: 'push' });
    endBranchFix({ agentId: PUSH_FIXER_ID, outcome });

    expect(pushLines()).toHaveLength(1);
    expect(wordOf(lineAt(0))).toBe(word);
    fireEvent.click(within(lineAt(0)).getByRole('button', { name: 'Dismiss' }));
    expect(pushLines()).toHaveLength(0);
  });
});

describe('the push fix on the session overview', () => {
  it('is one row under Now', async () => {
    const Overview = FIXING_PUSH_SCENES['fixing-push-overview'];
    if (Overview === undefined) {
      throw new Error('No overview scene');
    }
    render(
      <ToastProvider>
        <Overview />
      </ToastProvider>,
    );

    await screen.findByTestId(`now-row-${REBASE_FIXER_ID}`);
    expect(screen.getAllByText('Fix the push')).toHaveLength(1);
    expect(document.querySelector('[data-item-work]')).toBeNull();
  });
});
