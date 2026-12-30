import { isTextEntryTarget } from '../keyboard/isTypingTarget';

type Params = {
  readonly besides: Element | null;
};

export const hasFieldFocus = ({ besides }: Params): boolean =>
  document.activeElement !== besides && isTextEntryTarget(document.activeElement);
