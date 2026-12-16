import type { SessionId } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';
import { pullRequestReadOf, type PullRequestRead } from './pullRequestReadOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly now: number;
};

type OneParams = {
  readonly sessionId: SessionId;
  readonly read: PullRequestRead;
  readonly now: number;
};

type Open = {
  readonly sessionId: SessionId;
  readonly goal: string;
  readonly read: PullRequestRead;
};

const OPEN_STATES: ReadonlySet<string> = new Set(['draft', 'open', 'approved', 'queued']);

const oneAnswerOf = ({ sessionId, read, now }: OneParams): Answer =>
  answerOf({
    headline: read.checksLine,
    now,
    facts: read.facts,
    target: { kind: 'pullRequest', sessionId },
    asOf: read.fetchedAt,
    refresh: { kind: 'pullRequest', sessionId },
  });

export const prChecksAnswerOf = ({ state, sessionId, now }: Params): Answer => {
  if (sessionId !== null) {
    const read = pullRequestReadOf({ state, sessionId });
    const goal = sessionById(state.sessions, sessionId)?.goal ?? 'this session';
    return read === null
      ? answerOf({
          headline: `No pull request for ${goal} yet`,
          now,
          target: { kind: 'session', sessionId },
        })
      : oneAnswerOf({ sessionId, read, now });
  }
  const open: ReadonlyArray<Open> = openSessionsOf({ state }).flatMap((session) => {
    const read = pullRequestReadOf({ state, sessionId: session.id });
    const isOpen = read !== null && OPEN_STATES.has(read.state);
    return isOpen ? [{ sessionId: session.id, goal: session.goal, read }] : [];
  });
  const only = open.length === 1 ? open[0] : undefined;
  if (only !== undefined) {
    return oneAnswerOf({ sessionId: only.sessionId, read: only.read, now });
  }
  if (open.length === 0) {
    return answerOf({ headline: 'No open pull requests', now });
  }
  const red = open.filter((item) => !item.read.isGreen).length;
  const count = countNoun({ count: open.length, one: 'open pull request' });
  return answerOf({
    headline: red === 0 ? `${count}, all green` : `${count}, ${red} not green yet`,
    now,
    items: open.map((item) => ({
      key: item.sessionId,
      label: item.goal,
      detail: item.read.checksLine,
      target: { kind: 'pullRequest', sessionId: item.sessionId },
    })),
    asOf: Math.min(...open.map((item) => item.read.fetchedAt ?? now)),
  });
};
