import type { AppStore } from '../../../../../store/store';
import { STORY_SESSION_ID } from '../../scenes/story/storyWorld';
import { always } from './always';
import type { DemoHint } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isOtherControl } from './isOtherControl';

type StateParams = {
  readonly state: AppStore;
};

const TILE = '[data-needs-you-question]';
const ANSWER = `${TILE} [data-demo-anchor="question-answer"]`;

const hasAnswered = ({ state }: StateParams): boolean =>
  (state.sessionAnsweredQuestions[STORY_SESSION_ID] ?? []).some(
    (question) => question.status === 'answered',
  );

const hasPlan = ({ state }: StateParams): boolean =>
  (state.sessionPlans[STORY_SESSION_ID] ?? []).length > 0;

export const DIRECTION_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'story-answer',
    instruction: 'Press **Answer** to send the recommended decision to the planner.',
    working: [{ text: 'Codex is taking over', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: ANSWER,
    revealWhen: ({ root, state }) =>
      hasElement({ root, selector: ANSWER }) || hasAnswered({ state }),
    doneWhen: ({ state }) => hasAnswered({ state }) && hasPlan({ state }),
  },
];
