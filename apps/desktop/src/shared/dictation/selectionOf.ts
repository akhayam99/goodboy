import type { TextSpan } from './dictationTypes';
import { textControlOf } from './textControlOf';

type Params = {
  readonly element: HTMLElement;
};

export const selectionOf = ({ element }: Params): TextSpan | null => {
  const control = textControlOf({ element });
  if (control !== null) {
    const { selectionStart: start, selectionEnd: end } = control;
    return start === null ? null : { start, end: end ?? start };
  }
  const selection = document.getSelection();
  if (selection === null || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
    return null;
  }
  const lead = document.createRange();
  lead.selectNodeContents(element);
  lead.setEnd(range.startContainer, range.startOffset);
  const start = lead.toString().length;
  return { start, end: start + range.toString().length };
};
