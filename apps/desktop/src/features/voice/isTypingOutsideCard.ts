import { isTypingTarget } from '../../shared/keyboard/isTypingTarget';
import { VOICE_CARD_SELECTOR } from './voiceCardSelector';

type Params = {
  readonly target: EventTarget | null;
};

export const isTypingOutsideCard = ({ target }: Params): boolean =>
  isTypingTarget(target) &&
  target instanceof Element &&
  target.closest(VOICE_CARD_SELECTOR) === null;
