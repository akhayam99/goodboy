import { act } from '@testing-library/react';

type RowParams = {
  readonly row: Element;
};

type RightClickParams = {
  readonly target: Element;
};

export const labelOf = ({ row }: RowParams): Element => {
  const texts = Array.from(row.querySelectorAll('span')).filter(
    (span) => span.children.length === 0 && (span.textContent ?? '').trim() !== '',
  );
  return texts[0] ?? row;
};

export const rightClick = ({ target }: RightClickParams): MouseEvent => {
  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    button: 2,
    clientX: 24,
    clientY: 24,
  });
  act(() => {
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
    const range = document.createRange();
    range.selectNodeContents(target);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    target.dispatchEvent(event);
  });
  return event;
};

export const closeMenu = (): void => {
  act(() => {
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
  });
  window.getSelection()?.removeAllRanges();
};
