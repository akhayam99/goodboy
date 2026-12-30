// @vitest-environment happy-dom

import { fireEvent, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useListKeys } from '../useListKeys';
import { useLetterHold } from '.';

const markDone = vi.fn<(key: string) => void>();

type PressParams = {
  readonly key: string;
};

const press = ({ key }: PressParams): void => {
  fireEvent.keyDown(document.body, {
    key,
    code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
  });
};

const holdLetters = (): (() => void) => {
  const { result, unmount } = renderHook(() => {
    useListKeys({
      keys: ['refund'],
      selectedKey: 'refund',
      onSelect: () => undefined,
      onActivate: () => undefined,
      onDismiss: markDone,
    });
    return useLetterHold();
  });
  result.current();
  return unmount;
};

beforeEach(() => {
  markDone.mockReset();
});

it('keeps the keys of the list quiet through a whole word', () => {
  const leave = holdLetters();
  for (const key of 'else') {
    press({ key });
  }

  expect(markDone).not.toHaveBeenCalled();
  leave();
});

it.each(['Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])(
  'gives them back at %s',
  (key) => {
    const leave = holdLetters();
    press({ key });
    press({ key: 'e' });

    expect(markDone).toHaveBeenCalledOnce();
    leave();
  },
);

it('gives them back at a click', () => {
  const leave = holdLetters();
  fireEvent.pointerDown(document.body);
  press({ key: 'e' });

  expect(markDone).toHaveBeenCalledOnce();
  leave();
});

it('ends with the page that held them', () => {
  holdLetters()();
  const leave = renderHook(() =>
    useListKeys({
      keys: ['refund'],
      selectedKey: 'refund',
      onSelect: () => undefined,
      onActivate: () => undefined,
      onDismiss: markDone,
    }),
  ).unmount;
  press({ key: 'e' });

  expect(markDone).toHaveBeenCalledOnce();
  leave();
});
