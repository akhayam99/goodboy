import { askedQuestionsBySession } from '../../../store/slices/open-questions/held/askedQuestionsOf';
import { needsYouOf } from '../../board/needsYou/needsYouOf';
import { countNoun } from '../../../shared/utils/countNoun';
import { workspaceReposOf } from '../../../store/slices/repo-divergence/workspaceReposOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { isReviewAsk } from './isReviewAsk';
import { openSessionsOf } from './openSessionsOf';
import { trackerItemsOf } from './trackerItemsOf';
import { trackerItemTargetOf } from './trackerItemTargetOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

const UPDATE_PHRASES: Readonly<{ [language: string]: string }> = {
  en: 'update all my projects',
  it: 'aggiorna tutti i progetti a main',
};

export const nextMoveAnswerOf = ({ state, now }: Params): Answer => {
  const sessions = openSessionsOf({ state });
  const [move] = needsYouOf({
    sessions,
    infos: stageInfosOf({ state, sessions }),
    openQuestions: askedQuestionsBySession({ state }),
  }).moves;
  if (move !== undefined) {
    const goal = sessionById(state.sessions, move.sessionId)?.goal ?? null;
    return answerOf({
      headline: goal === null ? `Start with: ${move.title}` : `Start with ${goal}: ${move.title}`,
      now,
      target: { kind: 'session', sessionId: move.sessionId },
      about: [{ kind: 'session', id: move.sessionId }],
    });
  }
  const [review] = trackerItemsOf({ state })
    .filter(({ record }) => isReviewAsk({ record }))
    .sort((a, b) => Date.parse(a.record.updatedAt) - Date.parse(b.record.updatedAt));
  if (review !== undefined) {
    return answerOf({
      headline: `Review ${review.record.title}`,
      now,
      target: trackerItemTargetOf({ record: review.record }),
    });
  }
  const workspaceId = state.currentWorkspaceId;
  const behind = (
    workspaceId === null ? [] : workspaceReposOf({ projects: state.projects, workspaceId })
  ).filter((project) => (state.repoDivergence[project.id]?.behind ?? 0) > 0);
  if (behind.length > 0) {
    const many = countNoun({ count: behind.length, one: 'project' });
    const { choice, settled } = state.voiceLanguage;
    const language = state.voiceHeard?.language ?? settled ?? choice;
    const phrase = UPDATE_PHRASES[language] ?? UPDATE_PHRASES['en'] ?? '';
    return answerOf({
      headline: `${many} ${behind.length === 1 ? 'is' : 'are'} behind main. Say "${phrase}"`,
      now,
      facts: behind.map((project) => ({
        label: project.name,
        value: `${countNoun({ count: state.repoDivergence[project.id]?.behind ?? 0, one: 'commit' })} behind`,
      })),
    });
  }
  return answerOf({
    headline: 'Nothing waits for you. Pick a task to start',
    now,
    target: { kind: 'place', place: 'inbox' },
  });
};
