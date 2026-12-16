import type { Session } from '@goodboy/types';
import { describeSessionStage } from '../../session/session-stage';
import { cachedStageInfoOf } from '../../../store/slices/session-view/cachedStageInfoOf';
import type { AppStore } from '../../../store/store';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { formatAge } from '../../../shared/utils/time/formatAge';
import type { Answer } from '../answer';
import { agentsWordOf } from './agentsWordOf';
import { answerOf } from './answerOf';
import { pullRequestReadOf } from './pullRequestReadOf';

type Params = {
  readonly state: AppStore;
  readonly session: Session;
  readonly now: number;
};

export const sessionStatusAnswerOf = ({ state, session, now }: Params): Answer => {
  const stage = describeSessionStage(cachedStageInfoOf({ state, session }));
  const pr = pullRequestReadOf({ state, sessionId: session.id });
  const label = sentenceCase({ text: stage.label });
  const headline = stage.reason === '' ? label : `${label}: ${stage.reason}`;
  const prFact = pr?.facts[0];
  return answerOf({
    headline,
    now,
    facts: [
      { label: 'Session', value: session.goal },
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
    asOf: pr?.fetchedAt ?? null,
    refresh: pr === null ? null : { kind: 'pullRequest', sessionId: session.id },
  });
};
