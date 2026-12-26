// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  insertAgent,
  insertMessage,
  insertSession,
  insertTurnEvent,
  insertWorkspace,
  runDatabaseHygiene,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MessageId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ChatView } from '.';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const WHOLE = 'This transcript is no longer stored';
const START = 'The start of this transcript is no longer stored';

const isoAt = (ms: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION = aSession({
  id: brandId<SessionId>({ value: 'session-ledger' }),
  workspaceId: WORKSPACE_ID,
  goal: 'Settle the ledger',
});
const AGENT = anAgent({
  id: brandId<AgentId>({ value: 'agent-ledger' }),
  sessionId: SESSION.id,
  name: 'Scout',
  kind: 'scout',
  status: 'completed',
  startedAt: isoAt(NOW - 200 * DAY_MS),
});

let useAppStore: StoryStore;

type TurnParams = {
  readonly text: string;
  readonly daysAgo: number;
};

const seedTurn = async ({ text, daysAgo }: TurnParams): Promise<void> => {
  const at = isoAt(NOW - daysAgo * DAY_MS);
  await insertMessage(storySqlite(), {
    id: brandId<MessageId>({ value: `message-${daysAgo}` }),
    sessionId: SESSION.id,
    agentId: AGENT.id,
    role: 'user',
    content: text,
    createdAt: at,
  });
  await insertTurnEvent(storySqlite(), {
    id: `event-${daysAgo}`,
    sessionId: SESSION.id,
    agentId: AGENT.id,
    event: {
      kind: 'user_text',
      runId: brandId<ProviderRunId>({ value: `run-${daysAgo}` }),
      text,
      at,
    },
  });
};

const archiveDaysAgo = async ({ days }: { readonly days: number }): Promise<void> => {
  await storySqlite().execute('UPDATE sessions SET archived_at = ? WHERE id = ?', [
    NOW - days * DAY_MS,
    SESSION.id,
  ]);
};

const openChat = (agent = AGENT) => {
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [SESSION],
    sessionPhaseRuns: { [SESSION.id]: [agent] },
  });
  return render(
    <ToastProvider>
      <ChatView session={SESSION} agentId={agent.id} hasComposer={false} />
    </ToastProvider>,
  );
};

const failTrimReads = ({ times }: { readonly times: number }): { readonly reads: () => number } => {
  const db = storySqlite();
  const select = db.select.bind(db);
  let reads = 0;
  vi.spyOn(db, 'select').mockImplementation(async (sql, params) => {
    if (!sql.includes('first_message_at')) {
      return select(sql, params);
    }
    reads += 1;
    if (reads <= times) {
      throw new Error('database is locked');
    }
    return select(sql, params);
  });
  return { reads: () => reads };
};

beforeAll(async () => {
  installFakeResizeObserver();
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({});
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' }),
  });
  await insertSession(db, SESSION);
  await insertAgent(db, AGENT);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('a chat after the boot cleanup', () => {
  it('shows an old open session as it was, with no notice', async () => {
    await seedTurn({ text: 'Round the ledger totals', daysAgo: 200 });
    await runDatabaseHygiene({ db: storySqlite(), now: NOW });

    openChat();

    await screen.findByText('Round the ledger totals');
    expect(screen.queryByText(WHOLE)).toBeNull();
    expect(screen.queryByText(START)).toBeNull();
  });

  it('says a deleted transcript is gone, not that the agent has nothing to show', async () => {
    await seedTurn({ text: 'Round the ledger totals', daysAgo: 200 });
    await archiveDaysAgo({ days: 100 });
    await runDatabaseHygiene({ db: storySqlite(), now: NOW });

    openChat();

    await screen.findByText(WHOLE);
    expect(screen.queryByText(/It shares the session brief/)).toBeNull();
  });

  it('says so above the turns that are left when only the start is gone', async () => {
    await seedTurn({ text: 'Round the ledger totals', daysAgo: 200 });
    await storySqlite().execute('DELETE FROM turn_events');
    await seedTurn({ text: 'Now check payments-api', daysAgo: 1 });

    openChat();

    const kept = await screen.findByText('Now check payments-api');
    const notice = await screen.findByText(START);
    expect(notice.compareDocumentPosition(kept) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(screen.queryByText(WHOLE)).toBeNull();
  });

  it('says a blank chat could not be read, and Retry finds out that it is gone', async () => {
    await seedTurn({ text: 'Round the ledger totals', daysAgo: 200 });
    await storySqlite().execute('DELETE FROM turn_events');
    failTrimReads({ times: 1 });

    openChat();

    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.queryByText(/It shares the session brief/)).toBeNull();
    fireEvent.click(retry);

    await screen.findByText(WHOLE);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('draws nothing above the turns when that read fails', async () => {
    await seedTurn({ text: 'Round the ledger totals', daysAgo: 200 });
    const trim = failTrimReads({ times: Number.POSITIVE_INFINITY });

    openChat();

    await screen.findByText('Round the ledger totals');
    await waitFor(() => expect(trim.reads()).toBeGreaterThan(0));
    expect(screen.queryByText(START)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('keeps the plain empty state for an agent that never ran', async () => {
    openChat(anAgent({ id: AGENT.id, sessionId: SESSION.id, name: 'Scout', kind: 'scout' }));

    await screen.findByText(/It shares the session brief/);
    expect(screen.queryByText(WHOLE)).toBeNull();
  });
});
