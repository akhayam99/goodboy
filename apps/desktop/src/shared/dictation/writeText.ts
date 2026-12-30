import { changedSpanOf } from './changedSpanOf';
import { textPositionOf } from './textPositionOf';

type Params = {
  readonly element: HTMLElement;
  readonly value: string;
};

const writeEditable = ({ element, value }: Params): void => {
  const current = element.textContent ?? '';
  const { start, tail } = changedSpanOf({ from: current, to: value });
  const from = textPositionOf({ root: element, offset: start });
  const to = textPositionOf({ root: element, offset: current.length - tail });
  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  range.deleteContents();
  const added = value.slice(start, value.length - tail);
  if (added !== '') {
    range.insertNode(document.createTextNode(added));
  }
  element.normalize();
};

const setNative = ({ element, value }: Params): void => {
  if (element instanceof HTMLTextAreaElement) {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(
      element,
      value,
    );
    return;
  }
  if (element instanceof HTMLInputElement) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(element, value);
    return;
  }
  writeEditable({ element, value });
};

export const writeText = ({ element, value }: Params): void => {
  setNative({ element, value });
  element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
};
