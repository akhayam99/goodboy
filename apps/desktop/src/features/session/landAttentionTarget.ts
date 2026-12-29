import type { SessionAttentionReason, SessionId } from '@goodboy/types';
import { agentPlace, sessionPlace, useAppStore } from '../../store';
import { openAskedTab } from '../browser/openAskedTab';
import { askedQuestionsOf } from '../../store/slices/open-questions/held/askedQuestionsOf';
import { createLatestOnly } from '../../store/runtime/state-writes/latestOnly';
import { stageInfoOf } from '../../store/slices/session-view/stageInfoOf';
import { selectSessionById } from '../../store/slices/sessions/selectSessionById';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { ATTENTION_HANDLED_EVENT } from './attentionHandledEvent';
import { attentionPlace } from './attentionPlace';
import type { AttentionTarget } from './attentionTarget';
import { landExactPlace } from './landExactPlace';
import { requestMountIdOf } from './requestMountIdOf';
import { waitingQuestionsOf } from './waitingQuestionsOf';

export type AttentionLanding = 'landed' | 'handled';

type Params = {
  readonly target: AttentionTarget;
  readonly isFreshOpen?: boolean;
};

type LandParams = Params & {
  readonly isLatest: () => boolean;
};

const LANDING_KEY = 'landing';

type ShowParams = {
  readonly sessionId: SessionId;
  readonly reason: SessionAttentionReason;
};

const showSubjectOf = ({ sessionId, reason }: ShowParams): void => {
  if (reason === 'browser-ask') {
    openAskedTab({ sessionId });
    return;
  }
  if (reason !== 'open-question') {
    return;
  }
  const state = useAppStore.getState();
  const [question] = waitingQuestionsOf({
    questions: askedQuestionsOf({ state, sessionId }),
    agents: state.sessionPhaseRuns[sessionId] ?? [],
  });
  if (question?.createdByAgentId != null) {
    state.requestOpenQuestionScroll({
      agentId: question.createdByAgentId,
      questionId: question.id,
    });
  }
};

const goTo = ({ sessionId, reason }: ShowParams): void => {
  const state = useAppStore.getState();
  state.navigate({
    to: attentionPlace({
      state,
      sessionId,
      reason,
      mountId: requestMountIdOf({ state, sessionId, reason }),
    }),
  });
  showSubjectOf({ sessionId, reason });
};

const latestLanding = createLatestOnly();

const landOf = async ({
  target,
  isFreshOpen = false,
  isLatest,
}: LandParams): Promise<AttentionLanding> => {
  const state = useAppStore.getState();
  const { sessionId, reason, agentId, place } = target;
  if (selectSessionById(state, sessionId) === null) {
    return 'handled';
  }
  const session = sessionById(state.sessions, sessionId);
  const restingPlace =
    agentId === null || session === undefined
      ? sessionPlace({ sessionId })
      : agentPlace({ sessionId, agentId });
  if (session === undefined) {
    state.navigate({ to: restingPlace });
    return 'handled';
  }
  if (place !== undefined) {
    await landExactPlace({ sessionId, place, isLatest });
    return 'landed';
  }
  if (reason === null) {
    state.navigate({ to: restingPlace });
    return 'landed';
  }
  if (isFreshOpen) {
    goTo({ sessionId, reason });
    return 'landed';
  }
  const info = stageInfoOf(state, session);
  const isCurrent = info.attention === reason || (info.otherReasons ?? []).includes(reason);
  if (!isCurrent) {
    state.navigate({ to: restingPlace });
    return 'handled';
  }
  goTo({ sessionId, reason });
  return 'landed';
};

export const landAttentionTarget = async ({
  target,
  isFreshOpen,
}: Params): Promise<AttentionLanding> => {
  const claim = latestLanding.claim({ key: LANDING_KEY });
  const landing = await landOf({
    target,
    isFreshOpen: isFreshOpen === true,
    isLatest: claim.isCurrent,
  });
  if (landing === 'handled') {
    globalThis.dispatchEvent?.(new CustomEvent(ATTENTION_HANDLED_EVENT));
  }
  return landing;
};
