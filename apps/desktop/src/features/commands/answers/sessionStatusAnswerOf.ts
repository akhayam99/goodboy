import type { Session } from '@goodboy/types';
import { cachedStageInfoOf } from '../../../store/slices/session-view/cachedStageInfoOf';
import type { AppStore } from '../../../store/store';
import { formatAge } from '../../../shared/utils/time/formatAge';
import type { Answer } from '../answer';
import { agentsWordOf } from './agentsWordOf';
import { linkedAboutOf } from './linkedAboutOf';
import { answerOf } from './answerOf';
import { pullRequestReadOf } from './pullRequestReadOf';
import { statusHeadlineOf } from './statusHeadlineOf';

type Params = {
  readonly state: AppStore;
  readonly session: Session;
  readonly now: number;
};

export const sessionStatusAnswerOf = ({ state, session, now }: Params): Answer => {
  const { stage } = cachedStageInfoOf({ state, session });
  const pr = pullRequestReadOf({ state, sessionId: session.id });
  const headline = statusHeadlineOf({ title: session.goal, stage, read: pr, task: null });
  const prFact = pr?.facts[0];
  return answerOf({
    headline,
    now,
    facts: [
      { label: 'Agents', value: agentsWordOf({ state, sessionId: session.id }) },
      ...(pr === null || prFact === undefined
        ? []
        : [{ label: prFact.label, value: `${prFact.value}, ${pr.checksLine.toLowerCase()}` }]),
      {
        label: 'Last activity',
        value: formatAge({ from: session.updatedAt, now }),
      },
    ],
    target: { kind: 'session', sessionId: session.id },
    about: linkedAboutOf({
      state,
      task: null,
      pullRequest: null,
      sessionId: session.id,
      prNumber: pr?.number ?? null,
    }),
    asOf: pr?.fetchedAt ?? null,
    refresh: pr === null ? null : { workspaceId: null, sessionIds: [session.id] },
  });
};
