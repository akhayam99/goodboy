import type {
  Agent,
  AgentId,
  IsoDateTime,
  OpenQuestion,
  OpenQuestionId,
  SessionEventId,
  SessionEventKind,
  SessionEventPayload,
} from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { AT, gRootAgent } from '../../auto/testing/runGraphFixtures';
import { FIXTURE_NOW, FIXTURE_SESSION } from '../../auto/testing/autoViewFixtures';
import { questionFixture } from '../../../__tests__/helpers/actionFixtures';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import type {
  TimelineAgentEntry,
  TimelineEventEntry,
  TimelineQuestionEntry,
  TimelineTopLevelEntry,
} from '../timeline/buildTimelineGroups';
import type { KnownRequest } from '../work/workResultsOf';
import type { LeadSpeech } from '../work/workTypes';
import { runIdentity } from '../timeline/runIdentity';
import { sessionSpineOf } from '../timeline/sessionSpineOf';
import type { SpineItem, SpineRequest, SpineRun } from '../timeline/sessionSpineTypes';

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
  readonly askedAtMs?: number;
  readonly answer?: string;
  readonly byAgentId?: Agent['id'];
  readonly laneRootId?: string;
};

export const questionEntryOf = ({
  id,
  atMs,
  status = 'open',
  text = 'How many retries count as stuck?',
  askedAtMs = atMs,
  answer,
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
      createdAt: isoOf({ atMs: askedAtMs }),
      ...(answer === undefined ? {} : { userAnswer: answer }),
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
  readonly speechByLeadId?: ReadonlyMap<string, LeadSpeech>;
  readonly known?: ReadonlyArray<KnownRequest>;
};

export const spineOfFixture = ({
  entries,
  views = [],
  agents = [],
  now = SPINE_NOW,
  unread = [],
  speechByLeadId = new Map(),
  known = [],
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
    endedAgentIds: new Set(),
    unreadAgentIds: new Set(unread),
    mounts: [],
    speechByLeadId,
    known,
    now,
  });

type RunsOfParams = {
  readonly items: ReadonlyArray<SpineItem>;
};

export const runsOf = ({ items }: RunsOfParams): ReadonlyArray<SpineRun> =>
  items.flatMap((item): ReadonlyArray<SpineRun> => (item.kind === 'run' ? [item] : []));

export const requestsOf = ({ items }: RunsOfParams): ReadonlyArray<SpineRequest> =>
  items.flatMap((item): ReadonlyArray<SpineRequest> => (item.kind === 'request' ? [item] : []));

type BigSpineParams = {
  readonly times?: number;
};

export const bigSpineEntriesOf = ({
  times = 1,
}: BigSpineParams = {}): ReadonlyArray<TimelineTopLevelEntry> => {
  const trees = Array.from({ length: 32 * times }, (_, index) =>
    agentEntryOf({
      agent: { ...gRootAgent(), id: brandId<AgentId>({ value: `root-${index}` }) },
      kind: 'auto',
    }),
  );
  const decisions = Array.from({ length: 876 * times }, (_, index) =>
    eventEntryOf({
      id: `pd-${index}`,
      kind: 'decisions_changed',
      atMs: AT - (index % 5) * 86_400_000 + index * 1_000,
      payload:
        index % 3 === 0 ? { added: 1 } : { consolidatedAfter: `#${index} merged`, merged: 1 },
    }),
  );
  return [...trees, ...decisions];
};
