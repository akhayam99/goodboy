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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type ChatId,
  type ChatSummary,
  type IsoDateTime,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { aView } from '../../auto/testing/autoViewFixtures';
import type { ArgKind } from '../argKind';
import type { RawArg } from '../rawArgs';
import { resolveSpokenArgs } from './resolveSpokenArgs';

const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:05:00.000Z' });

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
});

type ChatParams = {
  readonly id: string;
  readonly title: string;
};

type AskParams = {
  readonly kind: ArgKind;
  readonly raw: RawArg;
};

const chatOf = ({ id, title }: ChatParams): ChatSummary => ({
  id: brandId<ChatId>({ value: id }),
  workspaceId: fx.workspace.id,
  title,
  provider: 'anthropic',
  model: 'default',
  effort: null,
  pinnedAt: null,
  archivedAt: null,
  lastActivityAt: AT,
  createdAt: AT,
  updatedAt: AT,
  preview: null,
  modelsUsed: [],
  messageCount: 4,
});

const askOf = ({ kind, raw }: AskParams) =>
  resolveSpokenArgs({
    schema: { target: { kind } },
    raw: { target: raw },
    picked: {},
    outcomes: [],
    screen: { sessionId: null },
    risk: 'act',
    state: store.getState(),
  });

type ShowParams = {
  readonly openId: string | null;
};

const showChats = ({ openId }: ShowParams) =>
  store.setState({
    ...fx.state,
    chatsByWorkspace: {
      [fx.workspace.id]: [
        chatOf({ id: 'chat-rounding', title: 'Rounding drift questions' }),
        chatOf({ id: 'chat-relay', title: 'Relay backoff ideas' }),
      ],
    },
    appStudio:
      openId === null ? null : { kind: 'chat', chatId: brandId<ChatId>({ value: openId }) },
  });

describe('the chat on screen', () => {
  it.each(['this chat', 'questa chat'])('is what "%s" means', async (spoken) => {
    showChats({ openId: 'chat-relay' });

    expect(await askOf({ kind: 'chat', raw: { spoken } })).toEqual({
      kind: 'resolved',
      args: { target: 'chat-relay' },
    });
  });

  it('asks which one when no chat is open', async () => {
    showChats({ openId: null });

    expect((await askOf({ kind: 'chat', raw: { spoken: 'this chat' } })).kind).toBe('clarify');
  });
});

describe('the Lead of the session on screen', () => {
  it('is the one still working when an older one has finished', async () => {
    const finished = aView({ phase: 'finished' });
    const live = aView();
    const oldRoot = brandId<AgentId>({ value: 'agent-lead-old' });
    store.setState({
      ...fx.state,
      autoTreeViews: {
        [fx.s2.id]: [
          { ...finished, tree: { ...finished.tree, rootAgentId: oldRoot, sessionId: fx.s2.id } },
          { ...live, tree: { ...live.tree, sessionId: fx.s2.id } },
        ],
      },
    });

    const result = await resolveSpokenArgs({
      schema: { session: { kind: 'session' }, lead: { kind: 'lead' } },
      raw: { session: { spoken: 'this' }, lead: { spoken: 'this' } },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s2.id },
      risk: 'act',
      state: store.getState(),
    });

    expect(result).toEqual({
      kind: 'resolved',
      args: { session: fx.s2.id, lead: live.tree.rootAgentId },
    });
  });
});

describe('a Lead named where an agent is asked for', () => {
  const FIRST = brandId<AgentId>({ value: 'agent-lead-first' });
  const SECOND = brandId<AgentId>({ value: 'agent-lead-second' });
  const CHILD = brandId<AgentId>({ value: 'agent-child' });

  type ShownParams = {
    readonly shown: AgentId | null;
  };

  const showLeads = ({ shown }: ShownParams) => {
    const viewOf = (root: AgentId, phase: 'done' | 'finished') => {
      const view = aView({ phase });
      return { ...view, tree: { ...view.tree, rootAgentId: root, sessionId: fx.s2.id } };
    };
    store.setState({
      ...fx.state,
      sessionPhaseRuns: {
        ...fx.state.sessionPhaseRuns,
        [fx.s2.id]: [
          anAgent({ id: FIRST, sessionId: fx.s2.id, kind: 'auto', name: 'Check the retry guard' }),
          anAgent({ id: SECOND, sessionId: fx.s2.id, kind: 'auto', name: 'Review the exports' }),
          anAgent({ id: CHILD, sessionId: fx.s2.id, kind: 'reviewer', parentAgentId: SECOND }),
        ],
      },
      autoTreeViews: { [fx.s2.id]: [viewOf(FIRST, 'done'), viewOf(SECOND, 'finished')] },
      selectedAgentId: { [fx.s2.id]: shown },
    });
  };

  const agentOf = (raw: RawArg) =>
    resolveSpokenArgs({
      schema: { target: { kind: 'agent' } },
      raw: { target: raw },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s2.id },
      risk: 'act',
      state: store.getState(),
      handles: {
        handleOf: () => 'l1',
        entryOf: ({ handle }) => (handle === 'l1' ? { kind: 'lead', value: FIRST } : null),
      },
    });

  it.each(['this lead', 'questo Lead', 'the current lead'])(
    'reads "%s" as the Lead that is open, or the one of the agent that is open',
    async (spoken) => {
      showLeads({ shown: SECOND });
      expect(await agentOf({ spoken })).toEqual({ kind: 'resolved', args: { target: SECOND } });

      showLeads({ shown: CHILD });
      expect(await agentOf({ spoken })).toEqual({ kind: 'resolved', args: { target: SECOND } });
    },
  );

  it.each(['the other lead', "l'altro Lead"])(
    'reads "%s" as the one that is not open',
    async (spoken) => {
      showLeads({ shown: FIRST });

      expect(await agentOf({ spoken })).toEqual({ kind: 'resolved', args: { target: SECOND } });
    },
  );

  it('asks which one when two could be the other and none is open', async () => {
    showLeads({ shown: null });

    expect((await agentOf({ spoken: 'the other lead' })).kind).toBe('clarify');
  });

  it('takes the handle of a Lead, and "this agent" is the agent that is open', async () => {
    showLeads({ shown: CHILD });

    expect(await agentOf({ handle: 'l1' })).toEqual({ kind: 'resolved', args: { target: FIRST } });
    expect(await agentOf({ spoken: 'this agent' })).toEqual({
      kind: 'resolved',
      args: { target: CHILD },
    });
  });
});

describe('money said with its currency', () => {
  it.each([
    ['five dollars', 5],
    ['dieci dollari', 10],
    ['$20', 20],
  ])('reads %s', async (spoken, amount) => {
    expect(await askOf({ kind: 'money', raw: { spoken } })).toEqual({
      kind: 'resolved',
      args: { target: amount },
    });
  });
});
