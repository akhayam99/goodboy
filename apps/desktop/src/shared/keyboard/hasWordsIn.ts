import { isTextEntryTarget } from './isTypingTarget';

type Params = {
  readonly target: EventTarget | null;
};

const TICK = 'input[type="checkbox"], input[type="radio"]';

export const hasWordsIn = ({ target }: Params): boolean => {
  if (!(target instanceof HTMLElement) || !isTextEntryTarget(target) || target.matches(TICK)) {
    return false;
  }
  const isField = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
  const words = isField ? target.value : target.textContent;
  return words.trim() !== '';
};
