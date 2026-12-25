import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { stepsEndOf } from './loop/stepsEndOf';

type Params = {
  readonly turn: VoiceTurnEntry;
  readonly text: string;
};

const OLD_END = /^Done(?:, \d+ steps)?\.$/;

export const isEndOfSteps = ({ turn, text }: Params): boolean =>
  turn.steps.length > 0 &&
  (text === turn.outcome ||
    text === stepsEndOf({ steps: turn.steps }) ||
    OLD_END.test(text) ||
    turn.steps.some((step) => step.reason === text));
