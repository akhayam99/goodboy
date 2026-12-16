import type { SessionAttentionReason } from '@goodboy/types';
import { needsYouOf } from '../../board/needsYou/needsYouOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

type Kind = {
  readonly label: string;
  readonly reasons: ReadonlyArray<SessionAttentionReason>;
};

const KINDS: ReadonlyArray<Kind> = [
  { label: 'Questions', reasons: ['open-question', 'slack-reply-waiting', 'unread-reply'] },
  { label: 'Permission asks', reasons: ['needs-approval', 'plan-approval', 'run-waits-for-go'] },
  {
    label: 'Failed runs',
    reasons: ['agent-error', 'run-stopped', 'push-failed', 'fix-couldnt-fix'],
  },
  { label: 'Pull requests', reasons: ['ci-failed', 'changes-requested', 'fix-needs-you'] },
];

export const needsMeAnswerOf = ({ state, now }: Params): Answer => {
  const sessions = openSessionsOf({ state });
  const needs = needsYouOf({
    sessions,
    infos: stageInfosOf({ state, sessions }),
    openQuestions: state.sessionOpenQuestions,
  });
  if (needs.moveCount === 0) {
    return answerOf({ headline: 'Nothing needs you right now', now });
  }
  const many = countNoun({ count: needs.moveCount, one: 'thing' });
  return answerOf({
    headline: `${many} ${needs.moveCount === 1 ? 'needs' : 'need'} you`,
    now,
    facts: KINDS.map((kind) => ({
      label: kind.label,
      count: needs.moves.filter((move) => kind.reasons.includes(move.reason)).length,
    }))
      .filter((kind) => kind.count > 0)
      .map((kind) => ({ label: kind.label, value: String(kind.count) })),
    target: { kind: 'place', place: 'board' },
    items: needs.moves.map((move) => ({
      key: move.id,
      label: move.title,
      detail: sessionById(state.sessions, move.sessionId)?.goal ?? null,
      target: { kind: 'session', sessionId: move.sessionId },
    })),
  });
};
