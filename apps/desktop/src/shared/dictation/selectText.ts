import type { TextSpan } from './dictationTypes';
import { textControlOf } from './textControlOf';
import { textPositionOf } from './textPositionOf';

type Params = {
  readonly element: HTMLElement;
  readonly span: TextSpan;
};

export const selectText = ({ element, span }: Params): void => {
  if (!element.isConnected || document.activeElement !== element) {
    return;
  }
  const control = textControlOf({ element });
  if (control !== null) {
    control.setSelectionRange(span.start, span.end);
    return;
  }
  const from = textPositionOf({ root: element, offset: span.start });
  const to = textPositionOf({ root: element, offset: span.end });
  document.getSelection()?.setBaseAndExtent(from.node, from.offset, to.node, to.offset);
};
