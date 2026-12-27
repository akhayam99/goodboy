// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionAttentionReason,
  type TurnEvent,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import { SessionNeed } from './index';

const WAIT = { timeout: 5_000 };
const AT = brandId<IsoDateTime>({ value: '2026-11-27T09:00:00.000Z' });
const RUN = brandId<ProviderRunId>({ value: 'run-ledger-core' });

const session = aSession();
const worker = anAgent({ sessionId: session.id });

const request: TurnEvent = {
  kind: 'permission_request',
  runId: RUN,
  toolUseId: 'tool-1',
  toolName: 'Bash',
  input: { command: 'pnpm test in payments-api' },
  at: AT,
};

const onOpen = vi.fn();
const onLeave = vi.fn();

let store: StoryStore;

type ShowParams = {
  readonly reason: SessionAttentionReason;
};

const show = ({ reason }: ShowParams) =>
  render(
    <ToastProvider>
      <SessionNeed
        session={session}
        reason={reason}
        headline="Weekly dependency sweep"
        isAway={false}
        hasOther={false}
        keysRef={{ current: null }}
        onOpen={onOpen}
        onLeave={onLeave}
        onShown={() => () => undefined}
      />
    </ToastProvider>,
  );

const untilArmed = (): Promise<void> =>
  waitFor(
    () => expect(document.querySelector('[data-session-need][data-armed]')).not.toBeNull(),
    WAIT,
  );

type LiveParams = {
  readonly name: RegExp;
};

const liveButton = ({ name }: LiveParams): Promise<HTMLButtonElement> =>
  waitFor(() => {
    const button = screen.getByRole<HTMLButtonElement>('button', { name });
    expect(button.disabled).toBe(false);
    return button;
  }, WAIT);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  onOpen.mockReset();
  await resetStoryStore();
  store.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [worker] },
    loadAgentTranscript: vi.fn(async () => undefined),
  });
});

afterEach(cleanup);

describe('SessionNeed', () => {
  it('allows a command of a session that is not open, and keeps the card when it fails', async () => {
    const allowAndContinue = vi.fn(async () => {
      throw new Error('the run is gone');
    });
    store.setState({
      allowAndContinue,
      transcripts: { [worker.id]: [request] },
      agentTurnState: { [worker.id]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
    });
    show({ reason: 'needs-approval' });

    fireEvent.click(await liveButton({ name: /^Allow/ }));

    expect(allowAndContinue).toHaveBeenCalledTimes(1);
    await liveButton({ name: /^Allow/ });
    expect(store.getState().currentSessionId).toBeNull();
  });

  it('opens the browser tab that asks', async () => {
    store.setState({
      browserSessionTabs: {
        [session.id]: [
          {
            id: 'invoices',
            sessionId: session.id,
            projectId: null,
            url: 'https://acme.test/invoices',
            title: 'Invoices',
            position: 0,
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      },
      browserLiveTabs: { [session.id]: { invoices: 'live-invoices' } },
      browserLends: {
        [session.id]: {
          'live-invoices': {
            tabId: 'live-invoices',
            sessionId: session.id,
            origin: 'https://acme.test',
            ...READ_ONLY_FACTS,
            canAct: true,
            isAtSignIn: true,
            ask: null,
          },
        },
      },
    });
    show({ reason: 'browser-ask' });

    await screen.findByRole('button', { name: 'Open the tab' }, WAIT);
    await untilArmed();
    fireEvent.click(await screen.findByRole('button', { name: 'Open the tab' }, WAIT));

    expect(store.getState().browserActiveTab[session.id]).toBe('invoices');
  });

  it('keeps a door to the session when the reason has no card of its own', async () => {
    show({ reason: 'unread-reply' });

    await screen.findByRole('button', { name: 'Open the session' }, WAIT);
    await untilArmed();
    fireEvent.click(await screen.findByRole('button', { name: 'Open the session' }, WAIT));
    screen.getByText('Weekly dependency sweep');

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
