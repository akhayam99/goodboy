import type { AppStore } from '../../../../../store/store';
import { STORY_SESSION_ID } from '../../scenes/story/storyWorld';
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
    label: 'Answer the agent',
    copy: 'Send your answer',
    progressCopy: 'Codex is taking over',
    instruction: 'Press **Answer** to send the recommended decision to the planner.',
    progress: 'Claude hit its limit. Codex is carrying on with the same task and writing the plan.',
    result: 'Claude hit its limit, so Codex picked up the same task and wrote the plan.',
    beat: 0,
    isBlocked: isOtherControl,
    anchor: ANSWER,
    revealWhen: ({ root, state }) =>
      hasElement({ root, selector: ANSWER }) || hasAnswered({ state }),
    doneWhen: ({ state }) => hasAnswered({ state }) && hasPlan({ state }),
  },
];
