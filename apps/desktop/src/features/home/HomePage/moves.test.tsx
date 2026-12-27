// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { currentStack } from '../../../store/slices/navigation/currentStack';
import { aPlanRow, aTree, aView } from '../../auto/testing/autoViewFixtures';
import { encodeAuthRequiredMessage } from '../../chat/turn';
import {
  harborline,
  mountGithubOf,
  mountOf,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../workspace/testing/sessionColumn';
import { HomePage } from './index';

const WAIT = { timeout: 5_000 };
const AT = brandId<IsoDateTime>({ value: '2026-12-22T09:00:00.000Z' });
const RUN = brandId<ProviderRunId>({ value: 'run-payments-api' });

let store: StoryStore;

type RequestParams = {
  readonly sessionId: SessionId;
};

const mount = () =>
  render(
    <ToastProvider>
      <HomePage workspaceId={harborline.id} />
    </ToastProvider>,
  );

const requestOf = async ({ sessionId }: RequestParams): Promise<HTMLElement> =>
  waitFor(() => {
    const card = document.querySelector<HTMLElement>(`[data-home-request="${sessionId}"]`);
    if (card === null) {
      throw new Error('no request');
    }
    return card;
  }, WAIT);

const untilArmed = (): Promise<void> =>
  waitFor(
    () => expect(document.querySelector('[data-session-need][data-armed]')).not.toBeNull(),
    WAIT,
  );

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  stubStoryInvoke({
    worktree_status: () => worktreeStatusOf({}),
    gh_run: () => ({ stdout: 'harborline/payments-api', stderr: '', exitCode: 0 }),
  });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    switchingToWorkspaceId: null,
    loadAgentTranscript: vi.fn(async () => undefined),
    loadAutoTrees: vi.fn(async () => undefined),
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('the moves of Home', () => {
  it('starts the analysis of failed checks in place, and keeps the card when it fails', async () => {
    const session = sessionOf({ goal: 'Retry failed card payments' });
    const place = mountOf({ session, project: paymentsApi });
    seedColumn({ store, sessions: [session], mounts: [[session, paymentsApi]] });
    const github = mountGithubOf({ mount: place, number: 57 });
    const pr = github.pr === null ? null : { ...github.pr, checks: 'failure' as const };
    const refreshSessionPrDetail = vi.fn(async () => {
      throw new Error('the host did not answer');
    });
    store.setState({
      refreshSessionPrDetail,
      mountGithub: { [place.mountId]: { ...github, pr, prs: pr === null ? [] : [pr] } },
      sessionGithub: { [session.id]: { ...github, pr } },
    });
    mount();

    const card = await requestOf({ sessionId: session.id });
    await within(card).findByText('Fix failing checks on #57', undefined, WAIT);
    await untilArmed();
    fireEvent.click(within(card).getByRole('button', { name: /^Analyze/ }));

    await waitFor(() => expect(refreshSessionPrDetail).toHaveBeenCalledTimes(1), WAIT);
    await within(card).findByText(/the host did not answer/, undefined, WAIT);
    expect(card.isConnected).toBe(true);
  });

  it('opens the plan of a Lead that waits for approval', async () => {
    const session = sessionOf({ goal: 'Rotate the processor signing secret' });
    const root = brandId<AgentId>({ value: 'agent-auto' });
    seedColumn({ store, sessions: [session], mounts: [[session, paymentsApi]] });
    store.setState({
      sessionPhaseRuns: {
        [session.id]: [anAgent({ id: root, sessionId: session.id, kind: 'auto', name: 'Lead' })],
      },
      autoTreeViews: {
        [session.id]: [
          {
            ...aView({ artifacts: [aPlanRow({ title: 'Rotate the secret in two steps' })] }),
            tree: { ...aTree(), sessionId: session.id, rootAgentId: root },
          },
        ],
      },
    });
    mount();

    const card = await requestOf({ sessionId: session.id });
    await within(card).findByText(/Rotate the secret in two steps/, undefined, WAIT);
    await untilArmed();
    fireEvent.click(within(card).getByRole('button', { name: /^Review/ }));

    await waitFor(() => expect(store.getState().currentSessionId).toBe(session.id), WAIT);
  });

  it('opens the sign in of the account an agent stopped on', async () => {
    const session = sessionOf({ goal: 'Compare our fees' });
    const worker = anAgent({ sessionId: session.id, runId: RUN });
    seedColumn({ store, sessions: [session], mounts: [[session, paymentsApi]] });
    store.setState({
      sessionPhaseRuns: { [session.id]: [worker] },
      agentTurnState: { [worker.id]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
      transcripts: {
        [worker.id]: [
          {
            kind: 'error',
            runId: RUN,
            message: encodeAuthRequiredMessage({ providerId: 'codex', identity: null }),
            at: AT,
          },
        ],
      },
    });
    mount();

    const card = await requestOf({ sessionId: session.id });
    await within(card).findByText('Sign in to Codex', undefined, WAIT);
    within(card).getByText('Generalist, a sign in');
    await untilArmed();
    fireEvent.click(within(card).getByRole('button', { name: /^Sign in/ }));

    await waitFor(
      () =>
        expect(currentStack(store.getState()).entries.at(-1)?.studio).toMatchObject({
          kind: 'connections',
          focus: { provider: 'codex', action: 'login' },
        }),
      WAIT,
    );
  });
});
