import type { SessionId } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import type { Answer, AnswerRefresh, AnswerTarget } from '../answer';
import { pullRequestSessionOf } from '../map/pullRequestSessionOf';
import type { PullRequestRef } from '../resolvedArgs';
import { answerOf } from './answerOf';
import { linkedAboutOf } from './linkedAboutOf';
import { openSessionsOf } from './openSessionsOf';
import { prReadOf, type PullRequestRead } from './prReadOf';
import { prVerdictOf } from './prVerdictOf';
import { pullRequestReadOf } from './pullRequestReadOf';
import { trackerAsOfOf } from './trackerAsOfOf';
import { trackerItemsOf, type TrackerItem } from './trackerItemsOf';
import { trackerItemTargetOf } from './trackerItemTargetOf';
import { trackerPrValueOf } from './trackerPrValueOf';
import { trackerRefreshOf } from './trackerRefreshOf';
import { workLinksOf } from './workLinksOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly pullRequest?: PullRequestRef | null;
  readonly now: number;
};

type Open = {
  readonly key: string;
  readonly label: string;
  readonly read: PullRequestRead;
  readonly target: AnswerTarget;
  readonly sessionId: SessionId | null;
  readonly item: TrackerItem | null;
  readonly refresh: AnswerRefresh | null;
};

type OneParams = {
  readonly state: AppStore;
  readonly open: Open;
  readonly now: number;
};

type SessionParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly now: number;
};

type NamedParams = {
  readonly state: AppStore;
  readonly pullRequest: PullRequestRef;
  readonly now: number;
};

const OPEN_STATES: ReadonlySet<string> = new Set(['draft', 'open', 'approved', 'queued']);

const oneAnswerOf = ({ state, open, now }: OneParams): Answer =>
  answerOf({
    headline: prVerdictOf({ read: open.read, label: open.read.title }),
    now,
    facts: open.read.facts,
    target: open.target,
    asOf: open.read.fetchedAt,
    refresh: open.refresh,
    about: linkedAboutOf({
      state,
      task: null,
      pullRequest: open.item,
      sessionId: open.sessionId,
      prNumber: open.read.number,
    }),
  });

const myTrackerPullRequestsOf = ({ state }: Pick<Params, 'state'>): ReadonlyArray<Open> => {
  return workLinksOf({ state }).flatMap(({ session, pullRequest }) => {
    const payload = pullRequest?.record.payload;
    if (
      session !== null ||
      pullRequest === null ||
      payload === undefined ||
      payload.provider !== 'github' ||
      payload.kind !== 'pr' ||
      payload.role !== 'author' ||
      !OPEN_STATES.has(payload.pr.state)
    ) {
      return [];
    }
    return [
      {
        key: pullRequest.record.key,
        label: pullRequest.record.title,
        read: prReadOf({ pr: payload.pr, runs: null, fetchedAt: pullRequest.fetchedAt }),
        target: trackerItemTargetOf({ record: pullRequest.record }),
        sessionId: null,
        item: pullRequest,
        refresh: trackerRefreshOf({ state }),
      },
    ];
  });
};

type ListParams = {
  readonly open: ReadonlyArray<Open>;
  readonly count: string;
};

const listHeadlineOf = ({ open, count }: ListParams): string => {
  const red = open.filter(
    (item) => item.read.checksState === 'failing' || item.read.checksState === 'running',
  ).length;
  if (red > 0) {
    return `${count}, ${red} not green yet`;
  }
  const silent = open.filter((item) => item.read.checksState === 'none').length;
  return silent === 0 ? `${count}, all green` : `${count}, ${silent} with no checks reported`;
};

const sessionAnswerOf = ({ state, sessionId, now }: SessionParams): Answer => {
  const read = pullRequestReadOf({ state, sessionId });
  const goal = sessionById(state.sessions, sessionId)?.goal ?? 'this session';
  return read === null
    ? answerOf({
        headline: `No pull request for ${goal} yet`,
        now,
        target: { kind: 'session', sessionId },
      })
    : oneAnswerOf({
        state,
        open: {
          key: sessionId,
          label: goal,
          read,
          target: { kind: 'pullRequest', sessionId },
          sessionId,
          item: null,
          refresh: { workspaceId: null, sessionIds: [sessionId] },
        },
        now,
      });
};

const namedAnswerOf = ({ state, pullRequest, now }: NamedParams): Answer => {
  const holder = pullRequestSessionOf({ state, pr: pullRequest });
  if (holder !== null && pullRequestReadOf({ state, sessionId: holder.sessionId }) !== null) {
    return sessionAnswerOf({ state, sessionId: holder.sessionId, now });
  }
  const item = trackerItemsOf({ state }).find(({ record }) => {
    const value = trackerPrValueOf({ record });
    return value !== null && value.repo === pullRequest.repo && value.number === pullRequest.number;
  });
  const payload = item?.record.payload;
  if (item === undefined || payload?.provider !== 'github' || payload.kind !== 'pr') {
    return answerOf({ headline: 'That pull request is no longer here', now });
  }
  return oneAnswerOf({
    state,
    open: {
      key: item.record.key,
      label: item.record.title,
      read: prReadOf({ pr: payload.pr, runs: null, fetchedAt: item.fetchedAt }),
      target: trackerItemTargetOf({ record: item.record }),
      sessionId: null,
      item,
      refresh: trackerRefreshOf({ state }),
    },
    now,
  });
};

export const prChecksAnswerOf = ({ state, sessionId, pullRequest = null, now }: Params): Answer => {
  if (pullRequest !== null) {
    return namedAnswerOf({ state, pullRequest, now });
  }
  if (sessionId !== null) {
    return sessionAnswerOf({ state, sessionId, now });
  }
  const open: ReadonlyArray<Open> = [
    ...openSessionsOf({ state }).flatMap((session): ReadonlyArray<Open> => {
      const read = pullRequestReadOf({ state, sessionId: session.id });
      const isOpen = read !== null && OPEN_STATES.has(read.state);
      return isOpen
        ? [
            {
              key: session.id,
              label: session.goal,
              read,
              target: { kind: 'pullRequest', sessionId: session.id },
              sessionId: session.id,
              item: null,
              refresh: { workspaceId: null, sessionIds: [session.id] },
            },
          ]
        : [];
    }),
    ...myTrackerPullRequestsOf({ state }),
  ];
  const only = open.length === 1 ? open[0] : undefined;
  if (only !== undefined) {
    return oneAnswerOf({ state, open: only, now });
  }
  if (open.length === 0) {
    return answerOf({
      headline: 'No open pull requests',
      now,
      asOf: trackerAsOfOf({ state }),
      refresh: trackerRefreshOf({ state }),
    });
  }
  const count = countNoun({ count: open.length, one: 'open pull request' });
  return answerOf({
    headline: listHeadlineOf({ open, count }),
    now,
    items: open.map((item) => ({
      key: item.key,
      label: item.label,
      detail: item.read.checksLine,
      target: item.target,
    })),
    asOf: Math.min(...open.map((item) => item.read.fetchedAt ?? now)),
    refresh: trackerRefreshOf({
      state,
      sessionIds: open.flatMap((item) => (item.sessionId === null ? [] : [item.sessionId])),
    }),
  });
};
