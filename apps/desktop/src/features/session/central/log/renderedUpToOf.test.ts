// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type SessionId,
} from '@goodboy/types';
import type { TimelineAgentEntry } from '../../timeline/buildTimelineGroups';
import type { SpineItem, SpineRun } from '../../timeline/sessionSpineTypes';
import { renderedUpToOf } from './renderedUpToOf';

const T1 = brandId<IsoDateTime>({ value: '2026-05-01T10:00:00.000Z' });
const T2 = brandId<IsoDateTime>({ value: '2026-05-01T11:00:00.000Z' });
const T3 = brandId<IsoDateTime>({ value: '2026-05-01T12:00:00.000Z' });

const agentOf = ({ id, lastFinishedAt }: { id: string; lastFinishedAt?: IsoDateTime }): Agent => ({
  id: brandId<AgentId>({ value: id }),
  sessionId: brandId<SessionId>({ value: 'session-harborline-1' }),
  ordinal: 1,
  name: id,
  status: 'completed',
  ...(lastFinishedAt === undefined ? {} : { lastFinishedAt }),
});

type EntryParams = {
  readonly agent: Agent;
  readonly children?: ReadonlyArray<TimelineAgentEntry>;
};

const entryOf = ({ agent, children = [] }: EntryParams): TimelineAgentEntry => ({
  kind: 'agent',
  id: agent.id,
  at: null,
  ordinal: 1,
  agent,
  agentKind: 'implementer',
  isMissingArtifact: false,
  stepLabel: null,
  openQuestions: [],
  terminalQuestions: [],
  children,
  answers: [],
  hasDuration: false,
  chain: null,
});

const runOf = ({ entry }: { readonly entry: TimelineAgentEntry }): SpineRun => ({
  kind: 'run',
  id: entry.id,
  runKind: 'agent',
  entry,
  agentId: entry.agent.id,
  state: 'done',
  stateWord: 'Done',
  question: null,
  title: entry.agent.name,
  atMs: 0,
  meta: [],
  isUnread: false,
  events: [],
  agentIds: [entry.agent.id, ...entry.children.map(({ agent }) => agent.id)],
  finishes: [entry, ...entry.children].flatMap(({ agent }) =>
    agent.lastFinishedAt == null ? [] : [[agent.id, agent.lastFinishedAt] as const],
  ),
  mountIds: [],
  text: entry.agent.name,
});

describe('renderedUpToOf', () => {
  it('is null when no agent row is shown', () => {
    expect(renderedUpToOf({ items: [] })).toBeNull();
  });

  it('is the newest finish among the rows shown, children included', () => {
    const items: ReadonlyArray<SpineItem> = [
      runOf({
        entry: entryOf({
          agent: agentOf({ id: 'a1', lastFinishedAt: T1 }),
          children: [entryOf({ agent: agentOf({ id: 'a2', lastFinishedAt: T3 }) })],
        }),
      }),
      runOf({ entry: entryOf({ agent: agentOf({ id: 'a3', lastFinishedAt: T2 }) }) }),
      { kind: 'day', id: 'today', label: 'Today' },
    ];
    expect(renderedUpToOf({ items })).toBe(T3);
  });

  it('is null when the rows shown have not finished a turn', () => {
    const items: ReadonlyArray<SpineItem> = [
      runOf({ entry: entryOf({ agent: agentOf({ id: 'a1' }) }) }),
    ];
    expect(renderedUpToOf({ items })).toBeNull();
  });
});
