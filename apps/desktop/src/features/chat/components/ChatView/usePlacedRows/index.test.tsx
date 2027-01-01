// @vitest-environment happy-dom

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type SessionExternalTask,
} from '@goodboy/types';
import { aView } from '../../../../auto/testing/autoViewFixtures';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../store/storyHarness';
import type { StoryStore } from '../../../../../store/storyHarness';
import type { ConversationRow } from '../../../utils/conversationRows';
import type { TranscriptInsertion } from '../../../../../shared/types/transcriptInsertion';
import { usePlacedRows } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);

const SESSION = brandId<SessionId>({ value: 'session-lead' });
const LEAD = aView({}).tree.rootAgentId;
const CHILD = brandId<AgentId>({ value: 'agent-tester' });
const SENT_AT = Date.UTC(2026, 11, 10, 9, 0, 0);

const CLAIMED = {
  rowId: 'outbox-1',
  createdAt: SENT_AT,
  text: 'Retry the failed refunds in ledger-core',
  images: [],
};

const TASK: SessionExternalTask = {
  sessionId: SESSION,
  provider: 'linear',
  externalId: 'issue-1',
  identifier: 'HBL-412',
  title: 'Retried webhooks post a second credit',
  url: 'https://linear.example/HBL-412',
  createdAt: brandId<IsoDateTime>({ value: new Date(SENT_AT).toISOString() }),
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const claimedView = () => ({ ...aView({}), claimedMessages: [CLAIMED] });

const echoRow: ConversationRow = {
  kind: 'item',
  key: 'operator-1',
  item: {
    kind: 'user_text',
    key: 'operator-1',
    text: CLAIMED.text,
    isOperatorEcho: true,
    outboxId: 'outbox-1',
    at: brandId<IsoDateTime>({ value: new Date(SENT_AT).toISOString() }),
  },
};

const deliveryRow: ConversationRow = {
  kind: 'item',
  key: 'auto-delivery-1',
  item: {
    kind: 'auto_delivery',
    key: 'auto-delivery-1',
    runId: brandId<ProviderRunId>({ value: 'run-1' }),
    text: `Artifacts in this tree\n${CLAIMED.text}`,
    outboxIds: ['outbox-1'],
    at: brandId<IsoDateTime>({ value: new Date(SENT_AT + 1000).toISOString() }),
  },
};

const textsOf = (rows: ReadonlyArray<ConversationRow>) =>
  rows.flatMap((row) =>
    row.kind === 'item' && row.item.kind === 'user_text' ? [row.item.text] : [],
  );

const NO_INSERTIONS: ReadonlyArray<TranscriptInsertion> = [];

type PlacedParams = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly agentId?: AgentId;
};

const placed = ({ rows, agentId = LEAD }: PlacedParams) => {
  const { result } = renderHook(() =>
    usePlacedRows({
      sessionId: SESSION,
      selectedAgentId: agentId,
      given: rows,
      added: NO_INSERTIONS,
    }),
  );
  return result.current;
};

describe('the message a new Lead was started with', () => {
  it('shows a claimed message once while no echo and no delivery is in the transcript', () => {
    useAppStore.setState({ autoTreeViews: { [SESSION]: [claimedView()] } });

    expect(textsOf(placed({ rows: [] }).rows)).toEqual([CLAIMED.text]);
  });

  it('shows a claimed message that holds only an image', () => {
    const image = {
      id: 'image-1',
      kind: 'image' as const,
      fileName: 'totals.png',
      mimeType: 'image/png',
      relPath: 'totals.png',
    };
    useAppStore.setState({
      autoTreeViews: {
        [SESSION]: [{ ...aView({}), claimedMessages: [{ ...CLAIMED, text: '', images: [image] }] }],
      },
    });

    expect(placed({ rows: [] }).rows.map((row) => row.key)).toEqual(['claimed-echo-outbox-1']);
  });

  it('shows a prompt from the click and once, before the Lead has it and after', () => {
    const turn = {
      id: 'turn-1',
      agentId: LEAD,
      content: CLAIMED.text,
      attachments: [],
      override: undefined,
      status: 'sending' as const,
      isDirect: true,
      createdAt: brandId<IsoDateTime>({ value: new Date(SENT_AT).toISOString() }),
    };
    useAppStore.setState({
      autoTreeViews: { [SESSION]: [aView({ phase: 'answering' })] },
      agentQueue: { [LEAD]: [turn] },
    });
    expect(textsOf(placed({ rows: [] }).rows)).toEqual([CLAIMED.text]);

    useAppStore.setState({
      autoTreeViews: {
        [SESSION]: [{ ...aView({ phase: 'deciding' }), claimedMessages: [CLAIMED] }],
      },
    });
    expect(textsOf(placed({ rows: [] }).rows)).toEqual([CLAIMED.text]);

    useAppStore.setState({ agentQueue: {} });
    expect(textsOf(placed({ rows: [echoRow] }).rows)).toEqual([CLAIMED.text]);
  });

  it('shows the echo of a typed message once, not a second copy', () => {
    useAppStore.setState({ autoTreeViews: { [SESSION]: [claimedView()] } });

    expect(textsOf(placed({ rows: [echoRow] }).rows)).toEqual([CLAIMED.text]);
  });

  it('keeps one copy when the delivery lands', () => {
    useAppStore.setState({ autoTreeViews: { [SESSION]: [claimedView()] } });

    const rows = placed({ rows: [echoRow, deliveryRow] }).rows;

    expect(textsOf(rows)).toEqual([CLAIMED.text]);
    expect(rows.map((row) => row.key)).toEqual(['operator-1', 'auto-delivery-1']);
  });

  it('adds nothing to the chat of another agent in the session', () => {
    useAppStore.setState({
      autoTreeViews: { [SESSION]: [claimedView()] },
      sessionExternalTasks: { [SESSION]: [TASK] },
    });

    const result = placed({ rows: [], agentId: CHILD });

    expect(textsOf(result.rows)).toEqual([]);
    expect(result.insertions).toEqual([]);
  });

  it('adds nothing for a session with no claimed message', () => {
    useAppStore.setState({ autoTreeViews: { [SESSION]: [aView({})] } });

    expect(textsOf(placed({ rows: [] }).rows)).toEqual([]);
  });

  it('opens a Lead started from a task with the task key and title, once', () => {
    useAppStore.setState({
      autoTreeViews: { [SESSION]: [aView({})] },
      sessionExternalTasks: { [SESSION]: [TASK] },
    });

    const result = placed({ rows: [] });

    expect(result.insertions.map((insertion) => insertion.key)).toEqual([
      'lead-task-opening-issue-1',
    ]);
  });

  it('shows no task line when a message was typed', () => {
    useAppStore.setState({
      autoTreeViews: { [SESSION]: [claimedView()] },
      sessionExternalTasks: { [SESSION]: [TASK] },
    });

    expect(placed({ rows: [echoRow] }).insertions.map((insertion) => insertion.key)).toEqual([
      'claimed-echoes',
    ]);
  });

  it('shows no task line when the session has no linked task', () => {
    useAppStore.setState({
      autoTreeViews: { [SESSION]: [aView({})] },
      sessionExternalTasks: { [SESSION]: [] },
    });

    expect(placed({ rows: [] }).insertions).toEqual([]);
  });
});
