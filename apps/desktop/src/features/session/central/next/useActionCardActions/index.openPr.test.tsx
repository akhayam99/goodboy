// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { brandId, type MountId, type ProjectId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import type { SuggestionActions } from '../../../../suggestions/useSuggestionActions';
import type { ScribeRequestState, SessionSuggestion } from '../../../../suggestions/types';
import { actionCardsOf } from '../actionCardsOf';

const { shape } = vi.hoisted(() => ({
  shape: { current: (): unknown => null },
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock({
    listNudgeEvents: vi.fn(async () => []),
  }),
);
vi.mock('../../../../suggestions/useNextStepOutcomes', () => ({
  recordNextStepOutcome: vi.fn(async () => 'event'),
  revertNextStepOutcome: vi.fn(async () => undefined),
}));
vi.mock('../../../../suggestions/useSuggestionActions', () => ({
  useSuggestionActions: () => () => shape.current(),
}));

import { useActionCardActions } from './index';

const SESSION = aSession({ id: FIXTURE_SESSION });
const WORKTREE = '/w/ledger-core';

type OpenPrParams = {
  readonly scribe: ScribeRequestState | null;
  readonly scribeError?: string | null;
};

const openPrOf = ({ scribe, scribeError = null }: OpenPrParams): SessionSuggestion => ({
  id: 'open-pr:mount-ledger',
  kind: 'open-pr',
  priority: 42,
  band: 2,
  title: 'Open a pull request for hl/postings',
  sessionId: FIXTURE_SESSION,
  fingerprint: 'open-pr:mount-ledger:3',
  targetKey: 'pr:mount-ledger',
  payload: {
    mountId: brandId<MountId>({ value: 'mount-ledger' }),
    projectId: brandId<ProjectId>({ value: 'project-ledger' }),
    projectName: 'ledger-core',
    branch: 'hl/postings',
    worktreePath: WORKTREE,
    ahead: 3,
    scribe,
    scribeError,
    targets: [],
  },
});

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

const IDLE: SuggestionActions = {
  primary: {
    label: 'Open pull request',
    isDisabled: false,
    failureTitle: "Couldn't open the pull request",
    run: async () => undefined,
  },
  onDismiss: null,
};

const cardOf = ({ suggestion }: { readonly suggestion: SessionSuggestion }) => {
  const [card] = actionCardsOf({ owners: [], suggestions: [suggestion], autoTargets: [] });
  if (card === undefined) {
    throw new Error('Expected the open pull request card');
  }
  return card;
};

let useAppStore: StoryStore;
const navigate = vi.fn();

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  navigate.mockReset();
  shape.current = () => IDLE;
  useAppStore.setState({ sessions: [SESSION], navigate });
});

afterEach(() => {
  cleanup();
});

describe('the Next card for opening a pull request', () => {
  it('offers Edit text, which opens the pull request tab of the worktree the card names', () => {
    const { result } = renderHook(() => useActionCardActions({ session: SESSION }), { wrapper });
    const card = cardOf({ suggestion: openPrOf({ scribe: null }) });

    const actions = result.current.actionsFor({ card });
    actions.second?.run();

    expect(actions.second?.label).toBe('Edit text');
    expect(actions.stop).toBeNull();
    expect(navigate).toHaveBeenCalledWith({
      to: branchPlace({ sessionId: FIXTURE_SESSION, mountPath: WORKTREE, tab: 'pr' }),
    });
  });

  it('shows Stop in place of Edit text while Scribe writes, and runs the stop', async () => {
    const stopRun = vi.fn(async () => undefined);
    shape.current = () => ({
      primary: null,
      onDismiss: null,
      stop: {
        label: 'Stop',
        ariaLabel: 'Stop writing the pull request text',
        failureTitle: "Couldn't stop the writing",
        run: stopRun,
      },
    });
    const { result } = renderHook(() => useActionCardActions({ session: SESSION }), { wrapper });
    const card = cardOf({ suggestion: openPrOf({ scribe: 'writing' }) });

    const actions = result.current.actionsFor({ card });
    await act(async () => {
      actions.stop?.run();
    });

    expect(actions.stop?.label).toBe('Stop');
    expect(actions.stop?.ariaLabel).toBe('Stop writing the pull request text');
    expect(actions.second).toBeNull();
    expect(actions.main).toBeNull();
    expect(stopRun).toHaveBeenCalledTimes(1);
  });

  it('shows why the stop failed on the card, and keeps the Stop', async () => {
    shape.current = () => ({
      primary: null,
      onDismiss: null,
      stop: {
        label: 'Stop',
        ariaLabel: 'Stop writing the pull request text',
        failureTitle: "Couldn't stop the writing",
        run: async () => {
          throw new Error('The agent would not stop.');
        },
      },
    });
    const { result } = renderHook(() => useActionCardActions({ session: SESSION }), { wrapper });
    const card = cardOf({ suggestion: openPrOf({ scribe: 'writing' }) });

    await act(async () => {
      result.current.actionsFor({ card }).stop?.run();
    });

    const after = result.current.actionsFor({ card });
    expect(after.failure).toBe('The agent would not stop.');
    expect(after.stop?.label).toBe('Stop');
  });

  it('shows the note a Stop that could not confirm left while Scribe still writes', () => {
    shape.current = () => ({
      primary: null,
      onDismiss: null,
      stop: {
        label: 'Stop',
        ariaLabel: 'Stop writing the pull request text',
        failureTitle: "Couldn't stop the writing",
        run: async () => undefined,
      },
    });
    const { result } = renderHook(() => useActionCardActions({ session: SESSION }), { wrapper });
    const card = cardOf({
      suggestion: openPrOf({
        scribe: 'writing',
        scribeError: "Couldn't stop the writing. Stop it again.",
      }),
    });

    const actions = result.current.actionsFor({ card });

    expect(actions.failure).toBe("Couldn't stop the writing. Stop it again.");
    expect(actions.stop?.label).toBe('Stop');
  });

  it('shows the failure Scribe or the create left, and relabels the verb Retry', () => {
    const { result } = renderHook(() => useActionCardActions({ session: SESSION }), { wrapper });
    const card = cardOf({
      suggestion: openPrOf({ scribe: 'failed', scribeError: 'gh pr create exited with 1' }),
    });

    const actions = result.current.actionsFor({ card });

    expect(actions.failure).toBe('gh pr create exited with 1');
    expect(actions.main?.label).toBe('Retry');
    expect(actions.main?.ariaLabel).toBe('Retry Open pull request');
  });

  it('shows no failure line and the plain verb when nothing failed', () => {
    const { result } = renderHook(() => useActionCardActions({ session: SESSION }), { wrapper });
    const card = cardOf({ suggestion: openPrOf({ scribe: null }) });

    const actions = result.current.actionsFor({ card });

    expect(actions.failure).toBeNull();
    expect(actions.main?.label).toBe('Open pull request');
  });
});
