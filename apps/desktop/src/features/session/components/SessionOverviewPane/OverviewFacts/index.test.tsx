// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  brandId,
  type Agent,
  type ChatId,
  type ChatSessionLinkId,
  type IsoDateTime,
  type MeasuredTurnSpan,
  type SessionExternalTask,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';

let useAppStore: StoryStore;
let OverviewFacts: typeof import('.').OverviewFacts;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ OverviewFacts } = await import('.'));
}, STORE_IMPORT_TIMEOUT_MS);

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'ws-harborline' });
const SESSION_ID = brandId<SessionId>({ value: 'session-duplicate-credit' });
const NOW = brandId<IsoDateTime>({ value: '2026-11-20T09:00:00.000Z' });
const CHAT_ID = brandId<ChatId>({ value: 'chat-retry' });
const SESSION = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });

type TaskParams = Partial<SessionExternalTask> & {
  readonly identifier: string;
  readonly title: string;
};

const taskOf = ({ identifier, title, ...rest }: TaskParams): SessionExternalTask => ({
  sessionId: SESSION_ID,
  provider: 'linear',
  externalId: identifier.toLowerCase(),
  identifier,
  title,
  url: `https://linear.app/harborline/issue/${identifier}`,
  createdAt: NOW,
  scope: 'session',
  relation: 'part-of',
  ...rest,
});

const HBL_412 = taskOf({
  identifier: 'HBL-412',
  title: 'Stop retried webhooks posting a second credit',
});

type SpanParams = {
  readonly agent: Agent;
  readonly from: string;
  readonly to: string;
};

const spanOf = ({ agent, from, to }: SpanParams): MeasuredTurnSpan => ({
  agentId: agent.id,
  parentAgentId: null,
  agentStatus: 'completed',
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: 'custom',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  effort: null,
  startedAtMs: Date.parse(from),
  endedAtMs: Date.parse(to),
  endReason: 'succeeded',
  costUsd: null,
  touchedMountIds: null,
});

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [SESSION],
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: SESSION_ID,
    chatsByWorkspace: { [WORKSPACE_ID]: [] },
    archivedChatsByWorkspace: { [WORKSPACE_ID]: [] },
    chatLinks: {},
    sessionExternalTasks: { [SESSION_ID]: [] },
  });
});

afterEach(cleanup);

const facts = (): HTMLElement => {
  const row = document.querySelector<HTMLElement>('[data-overview-facts]');
  if (row === null) {
    throw new Error('The facts row is missing');
  }
  return row;
};

describe('OverviewFacts origin', () => {
  it('leads with Link a task in words when nothing is linked', () => {
    render(<OverviewFacts session={SESSION} />);

    expect(facts().textContent).toBe('Link a task·Set a limit');
    expect(within(facts()).queryByText(/From chat/)).toBeNull();
  });

  it('leads with the key of the one linked ticket, says its title, and opens it', () => {
    useAppStore.setState({ sessionExternalTasks: { [SESSION_ID]: [HBL_412] } });
    render(<OverviewFacts session={SESSION} />);

    expect(facts().firstElementChild?.matches('[data-linked-work]')).toBe(true);
    const open = within(facts()).getByRole('button', {
      name: 'Open HBL-412, Stop retried webhooks posting a second credit',
    });
    expect(open.textContent).toBe('HBL-412');
    expect(within(facts()).queryByRole('button', { name: /linked tasks/ })).toBeNull();

    fireEvent.click(open);

    expect(useAppStore.getState().focusedExternalTask[SESSION_ID]?.externalId).toBe('hbl-412');
  });

  it('says ticket, spend and agent time on one line', () => {
    useAppStore.setState({
      sessionExternalTasks: { [SESSION_ID]: [HBL_412] },
      sessionPhaseRuns: {
        [SESSION_ID]: [
          anAgent({
            sessionId: SESSION_ID,
            startedAt: NOW,
            completedAt: brandId<IsoDateTime>({ value: '2026-11-20T14:48:00.000Z' }),
          }),
        ],
      },
    });
    render(<OverviewFacts session={SESSION} />);

    expect(facts().textContent).toBe('HBL-412·Set a limit· 5h 48m of agent time');
  });

  it('ends the time of a stopped agent when it stopped', () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION_ID]: [
          anAgent({
            sessionId: SESSION_ID,
            status: 'stopped',
            startedAt: NOW,
            stoppedAt: brandId<IsoDateTime>({ value: '2026-11-20T09:12:00.000Z' }),
          }),
        ],
      },
    });
    render(<OverviewFacts sessionId={SESSION_ID} />);

    expect(facts().textContent).toContain('· 12m of agent time');
  });

  it('adds the turns of an agent used again, not the days between them', () => {
    const agent = anAgent({
      sessionId: SESSION_ID,
      status: 'completed',
      startedAt: brandId<IsoDateTime>({ value: '2026-11-23T09:00:00.000Z' }),
      completedAt: brandId<IsoDateTime>({ value: '2026-11-23T09:05:00.000Z' }),
    });
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION_ID]: [agent] },
      sessionTurnSpans: {
        [SESSION_ID]: [
          spanOf({ agent, from: '2026-11-20T09:00:00.000Z', to: '2026-11-20T09:30:00.000Z' }),
          spanOf({ agent, from: '2026-11-23T09:00:00.000Z', to: '2026-11-23T09:05:00.000Z' }),
        ],
      },
    });
    render(<OverviewFacts sessionId={SESSION_ID} />);

    expect(facts().textContent).toContain('· 35m of agent time');
  });

  it('names the session part-of ticket first and keeps the others behind +N', () => {
    useAppStore.setState({
      sessionExternalTasks: {
        [SESSION_ID]: [
          taskOf({
            identifier: 'HBL-398',
            title: 'Ledger rounding on refunds',
            scope: 'branch',
            branch: 'hl/ledger-rounding',
          }),
          taskOf({ identifier: 'HBL-405', title: 'Payout limits', relation: 'closes' }),
          HBL_412,
        ],
      },
    });
    render(<OverviewFacts session={SESSION} />);

    expect(within(facts()).getByRole('button', { name: /^Open HBL-412,/ })).toBeInstanceOf(
      HTMLElement,
    );
    expect(within(facts()).queryByText('HBL-398')).toBeNull();
    const more = within(facts()).getByRole('button', { name: 'Show all 3 linked tasks' });
    expect(more.textContent).toBe('+2');

    fireEvent.click(more);

    expect(screen.getByRole('dialog', { name: 'Linked tasks' })).toBeInstanceOf(HTMLElement);
    expect(useAppStore.getState().activeLens[SESSION_ID] ?? null).toBeNull();
  });

  it('names the first session part-of ticket even when a branch row of another ticket comes first', () => {
    useAppStore.setState({
      sessionExternalTasks: {
        [SESSION_ID]: [
          taskOf({
            identifier: 'HBL-398',
            title: 'Ledger rounding on refunds',
            scope: 'branch',
            branch: 'hl/ledger-rounding',
          }),
          HBL_412,
          taskOf({ identifier: 'HBL-398', title: 'Ledger rounding on refunds' }),
        ],
      },
    });
    render(<OverviewFacts session={SESSION} />);

    expect(within(facts()).getByRole('button', { name: /^Open HBL-412,/ })).toBeInstanceOf(
      HTMLElement,
    );
    expect(
      within(facts()).getByRole('button', { name: 'Show all 2 linked tasks' }).textContent,
    ).toBe('+1');
  });

  it('leads with the ticket and draws no chat line when a chat also started the session', () => {
    useAppStore.setState({
      sessionExternalTasks: { [SESSION_ID]: [HBL_412] },
      chatsByWorkspace: {
        [WORKSPACE_ID]: [
          {
            id: CHAT_ID,
            workspaceId: WORKSPACE_ID,
            title: 'Payments retry design',
            provider: 'anthropic',
            model: 'sonnet-5',
            effort: null,
            pinnedAt: null,
            archivedAt: null,
            createdAt: NOW,
            updatedAt: NOW,
            lastActivityAt: NOW,
            preview: null,
            modelsUsed: [],
            messageCount: 0,
          },
        ],
      },
      chatLinks: {
        [CHAT_ID]: [
          {
            id: brandId<ChatSessionLinkId>({ value: 'link-chat-retry' }),
            chatId: CHAT_ID,
            sessionId: SESSION_ID,
            messageId: null,
            kind: 'new',
            createdAt: NOW,
          },
        ],
      },
    });
    render(<OverviewFacts session={SESSION} />);

    expect(facts().firstElementChild?.matches('[data-linked-work]')).toBe(true);
    expect(within(facts()).queryByText(/From chat|Payments retry design/)).toBeNull();
  });
});
