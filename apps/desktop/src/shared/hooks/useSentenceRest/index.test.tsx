// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { StudioDetail } from '../../components/StudioShell/StudioDetail';
import { useListKeys } from '../useListKeys';
import { useSentenceRest } from '.';

const markDone = vi.fn<(key: string) => void>();

type PressParams = {
  readonly key: string;
};

const Page = () => {
  useSentenceRest();
  useListKeys({
    keys: ['refund'],
    selectedKey: 'refund',
    onSelect: () => undefined,
    onActivate: () => undefined,
    onDismiss: markDone,
  });
  return (
    <>
      <StudioDetail>
        <input aria-label="Reply" />
        <input aria-label="Add the text" type="checkbox" defaultChecked />
        <div aria-label="Note" role="textbox" tabIndex={0}>
          is this
        </div>
      </StudioDetail>
      <input aria-label="Search everything" />
    </>
  );
};

const press = ({ key }: PressParams): void => {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key,
    code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
  });
};
const reply = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Reply' });

beforeEach(() => {
  markDone.mockReset();
  render(<Page />);
});

afterEach(cleanup);

it('rests the letters after Escape in a field with words', () => {
  reply().focus();
  fireEvent.change(reply(), { target: { value: 'is this' } });
  press({ key: 'Escape' });
  reply().blur();
  for (const key of 'else') {
    press({ key });
  }

  expect(markDone).not.toHaveBeenCalled();
});

it('rests them after Escape in a text that is no form field', () => {
  const note = screen.getByRole('textbox', { name: 'Note' });
  Object.defineProperty(note, 'isContentEditable', { value: true });
  note.focus();
  press({ key: 'Escape' });
  note.blur();
  press({ key: 'e' });

  expect(markDone).not.toHaveBeenCalled();
});

it.each(['', '  '])('leaves them on after Escape in a field with "%s"', (value) => {
  reply().focus();
  fireEvent.change(reply(), { target: { value } });
  press({ key: 'Escape' });
  reply().blur();
  press({ key: 'e' });

  expect(markDone).toHaveBeenCalledOnce();
});

it('leaves them on after Escape in a field that is not of the page', () => {
  const search = screen.getByRole('textbox', { name: 'Search everything' });
  search.focus();
  fireEvent.change(search, { target: { value: 'refund' } });
  press({ key: 'Escape' });
  search.blur();
  press({ key: 'e' });

  expect(markDone).toHaveBeenCalledOnce();
});

it('leaves them on after Escape on a checkbox', () => {
  const tick = screen.getByRole('checkbox', { name: 'Add the text' });
  tick.focus();
  press({ key: 'Escape' });
  tick.blur();
  press({ key: 'e' });

  expect(markDone).toHaveBeenCalledOnce();
});

it('gives them back once the sentence goes on in the field', () => {
  reply().focus();
  fireEvent.change(reply(), { target: { value: 'is this' } });
  press({ key: 'Escape' });
  press({ key: 'x' });
  reply().blur();
  press({ key: 'e' });

  expect(markDone).toHaveBeenCalledOnce();
});
