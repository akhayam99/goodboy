import type {
  Agent,
  IsoDateTime,
  OpenQuestion,
  OpenQuestionId,
  SessionEventId,
  SessionEventKind,
  SessionEventPayload,
} from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { FIXTURE_NOW, FIXTURE_SESSION } from '../../auto/testing/autoViewFixtures';
import { questionFixture } from '../../../__tests__/helpers/actionFixtures';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import type {
  TimelineAgentEntry,
  TimelineEventEntry,
  TimelineQuestionEntry,
  TimelineTopLevelEntry,
} from './buildTimelineGroups';
import { runIdentity } from './runIdentity';
import { sessionSpineOf } from './sessionSpineOf';
import type { SpineItem, SpineRun } from './sessionSpineTypes';

export const SPINE_NOW = FIXTURE_NOW + 3_600_000;

type IsoOfParams = {
  readonly atMs: number;
};

export const isoOf = ({ atMs }: IsoOfParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(atMs).toISOString() });

type AgentEntryParams = {
  readonly agent: Agent;
  readonly kind?: TimelineAgentEntry['agentKind'];
  readonly children?: ReadonlyArray<TimelineAgentEntry>;
  readonly atMs?: number;
};

export const agentEntryOf = ({
  agent,
  kind = 'implementer',
  children = [],
  atMs = FIXTURE_NOW,
}: AgentEntryParams): TimelineAgentEntry => ({
  kind: 'agent',
  id: `agent:${agent.id}`,
  at: isoOf({ atMs }),
  ordinal: 0,
  agent,
  agentKind: kind,
  isMissingArtifact: false,
  stepLabel: null,
  openQuestions: [],
  terminalQuestions: [],
  children,
  answers: [],
  hasDuration: false,
  chain: null,
});

type EventEntryParams = {
  readonly id: string;
  readonly kind: SessionEventKind;
  readonly atMs: number;
  readonly payload?: SessionEventPayload;
};

export const eventEntryOf = ({
  id,
  kind,
  atMs,
  payload = {},
}: EventEntryParams): TimelineEventEntry => ({
  kind: 'event',
  id: `event:${id}`,
  at: isoOf({ atMs }),
  event: {
    id: brandId<SessionEventId>({ value: id }),
    sessionId: FIXTURE_SESSION,
    kind,
    payload,
    createdAt: isoOf({ atMs }),
  },
});

type QuestionEntryParams = {
  readonly id: string;
  readonly atMs: number;
  readonly status?: OpenQuestion['status'];
  readonly text?: string;
  readonly byAgentId?: Agent['id'];
  readonly laneRootId?: string;
};

export const questionEntryOf = ({
  id,
  atMs,
  status = 'open',
  text = 'How many retries count as stuck?',
  byAgentId,
  laneRootId,
}: QuestionEntryParams): TimelineQuestionEntry => ({
  kind: 'question',
  id: `question:${id}`,
  at: isoOf({ atMs }),
  questions: [
    questionFixture({
      id: brandId<OpenQuestionId>({ value: id }),
      status,
      text,
      ...(byAgentId === undefined ? {} : { createdByAgentId: byAgentId }),
    }),
  ],
  lane:
    laneRootId === undefined
      ? null
      : {
          identity: runIdentity({ laneIndex: 0, seed: 0 }),
          rootEntryId: laneRootId,
        },
});

type SpineParams = {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
  readonly views?: ReadonlyArray<AutoTreeView>;
  readonly agents?: ReadonlyArray<Agent>;
  readonly now?: number;
  readonly unread?: ReadonlyArray<string>;
};

export const spineOfFixture = ({
  entries,
  views = [],
  agents = [],
  now = SPINE_NOW,
  unread = [],
}: SpineParams): ReadonlyArray<SpineItem> =>
  sessionSpineOf({
    entries,
    autoViews: views,
    agents,
    turnByAgentId: new Map(),
    openQuestions: entries.flatMap((entry) =>
      entry.kind === 'question'
        ? entry.questions.filter((question) => question.status === 'open')
        : [],
    ),
    spendByAgentId: new Map(),
    resolveFactsByAgentId: new Map(),
    jobFactsByAgentId: new Map(),
    autoFactsByAgentId: new Map(),
    unreadAgentIds: new Set(unread),
    mounts: [],
    now,
  });

type RunsOfParams = {
  readonly items: ReadonlyArray<SpineItem>;
};

export const runsOf = ({ items }: RunsOfParams): ReadonlyArray<SpineRun> =>
  items.flatMap((item): ReadonlyArray<SpineRun> => (item.kind === 'run' ? [item] : []));
