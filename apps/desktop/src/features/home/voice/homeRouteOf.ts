import { wordsOf } from '../../commands/resolve/wordsOf';
import type { PlanInputStep } from '../../commands/plan';
import type { AppStore } from '../../../store/store';
import { replyOptionOf } from '../../voice/replyOptionOf';
import { homeAnswersOf } from './homeAnswersOf';
import { homeDeck } from './homeDeck';
import { homeWordOf } from './homeWordOf';

type Params = {
  readonly state: AppStore;
  readonly text: string;
};

type HomeRoute =
  | { readonly kind: 'steps'; readonly steps: ReadonlyArray<PlanInputStep> }
  | { readonly kind: 'clarify'; readonly question: string };

type AnswerParams = {
  readonly index: number;
};

const WHICH = 'Which answer do you mean? Say its words, or the first, the second.';

const MIN_PART_WORDS = 2;

const answerStepOf = ({ index }: AnswerParams): HomeRoute => ({
  kind: 'steps',
  steps: [{ commandId: 'home.answer', args: { number: index + 1 } }],
});

export const homeRouteOf = ({ state, text }: Params): HomeRoute | null => {
  const card = homeDeck.card({ state });
  if (card === null) {
    return null;
  }
  const commandId = homeWordOf({ text });
  if (commandId !== null) {
    return { kind: 'steps', steps: [{ commandId, args: {} }] };
  }
  const options = homeAnswersOf({ card });
  const exact = replyOptionOf({ text, options });
  if (exact !== null) {
    return answerStepOf({ index: exact });
  }
  const said = wordsOf({ text });
  if (said.length < MIN_PART_WORDS) {
    return null;
  }
  const near = options.flatMap((option, index) => {
    const words = new Set(wordsOf({ text: option }));
    return said.every((word) => words.has(word)) ? [index] : [];
  });
  const [only] = near;
  if (only === undefined) {
    return null;
  }
  return near.length === 1 ? answerStepOf({ index: only }) : { kind: 'clarify', question: WHICH };
};
