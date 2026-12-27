import { askedQuestionsBySession } from '../../../store/slices/open-questions/held/askedQuestionsOf';
import type { SessionAttentionReason } from '@goodboy/types';
import { needsYouOf } from '../../board/needsYou/needsYouOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import type { Answer, AnswerTarget } from '../answer';
import { answerOf } from './answerOf';
import { isReviewAsk } from './isReviewAsk';
import { openSessionsOf } from './openSessionsOf';
import { trackerAsOfOf } from './trackerAsOfOf';
import { trackerItemsOf } from './trackerItemsOf';
import { trackerItemTargetOf } from './trackerItemTargetOf';
import { unreadTrackerFactsOf } from './unreadTrackerFactsOf';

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
  {
    label: 'Permission asks',
    reasons: ['needs-approval', 'plan-approval', 'run-waits-for-go', 'browser-ask'],
  },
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
    openQuestions: askedQuestionsBySession({ state }),
  });
  const reviews = trackerItemsOf({ state })
    .filter(({ record }) => isReviewAsk({ record }))
    .sort((a, b) => Date.parse(b.record.updatedAt) - Date.parse(a.record.updatedAt));
  const asOf = trackerAsOfOf({ state });
  const unread = unreadTrackerFactsOf({ state });
  const waiting = needs.cards.length;
  if (waiting + reviews.length === 0) {
    return answerOf({ headline: 'Nothing needs you right now', now, facts: unread, asOf });
  }
  const headline =
    waiting === 0
      ? `${countNoun({ count: reviews.length, one: 'review' })} ${reviews.length === 1 ? 'is' : 'are'} asked of you`
      : `${countNoun({ count: waiting, one: 'thing' })} ${waiting === 1 ? 'needs' : 'need'} you`;
  return answerOf({
    headline,
    now,
    facts: [
      ...KINDS.map((kind) => ({
        label: kind.label,
        count: needs.moves.filter((move) => kind.reasons.includes(move.reason)).length,
      })),
      { label: 'Reviews for you', count: reviews.length },
    ]
      .filter((kind) => kind.count > 0)
      .map((kind) => ({ label: kind.label, value: String(kind.count) }))
      .concat(unread),
    target: { kind: 'place', place: needs.moveCount === 0 ? 'inbox' : 'board' },
    items: [
      ...needs.moves.map((move) => ({
        key: move.id,
        label: move.title,
        detail: sessionById(state.sessions, move.sessionId)?.goal ?? null,
        target: { kind: 'session', sessionId: move.sessionId } satisfies AnswerTarget,
      })),
      ...reviews.map(({ record }) => ({
        key: record.key,
        label: `Review ${record.title}`,
        detail: [record.identifier, record.context].filter((text) => text !== '').join(' · '),
        target: trackerItemTargetOf({ record }),
      })),
    ],
    asOf,
  });
};
