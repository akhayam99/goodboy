// @vitest-environment happy-dom
import { useEffect, useMemo, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createDecisionDesk, type DecisionDesk } from '../../decisionDesk';
import { DecisionDeskContext } from '../../decisionDeskContext';
import { DecisionListContext } from '../../decisionListContext';
import { DecisionAsk } from '.';

const CHOICES = [
  { value: 'event', label: 'The event id' },
  { value: 'invoice', label: 'The invoice' },
];

type BoxProps = {
  readonly desk: DecisionDesk;
};

const Box = ({ desk }: BoxProps) => {
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState('');
  const latest = useRef(value);
  latest.current = value;
  useEffect(
    () =>
      desk.attachField({
        field: {
          isEmpty: () => latest.current === '',
          write: ({ text }) => setValue(text),
          focus: () => fieldRef.current?.focus(),
        },
      }),
    [desk],
  );
  return (
    <textarea
      ref={fieldRef}
      aria-label="Message"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (
          desk.press({
            key: event.key,
            hasModifier: event.metaKey,
            isEscape: event.key === 'Escape',
          })
        ) {
          event.preventDefault();
        }
      }}
    />
  );
};

type ChatProps = {
  readonly desk: DecisionDesk;
  readonly onAnswer: (params: { readonly value: string | null }) => void;
  readonly isKeyAllowed?: boolean;
  readonly isAsked?: boolean;
  readonly error?: string | null;
};

const Chat = ({ desk, onAnswer, isKeyAllowed = true, isAsked = true, error = null }: ChatProps) => {
  const [openId, setOpenId] = useState('question');
  const list = useMemo(
    () => ({ openId, count: 2, choose: ({ id }: { readonly id: string }) => setOpenId(id) }),
    [openId],
  );
  return (
    <DecisionDeskContext.Provider value={desk}>
      <DecisionListContext.Provider value={list}>
        {isAsked ? (
          <DecisionAsk
            id="question"
            asker="The Lead asks"
            question="What makes two webhooks the same event?"
            short="A question waits for you"
            choices={CHOICES}
            main={{ label: 'Answer', isBusy: false, isDisabled: false }}
            isKeyAllowed={isKeyAllowed}
            error={error}
            onAnswer={onAnswer}
          />
        ) : null}
        <DecisionAsk
          id="push"
          asker="The Lead asks"
          question="Push hl/credit-once?"
          short="A push waits for you"
          main={{ label: 'Push', isBusy: false, isDisabled: false }}
          isKeyAllowed={false}
          onAnswer={onAnswer}
        />
        <Box desk={desk} />
      </DecisionListContext.Provider>
    </DecisionDeskContext.Provider>
  );
};

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Message' });

type HoldParams = {
  readonly desk: DecisionDesk;
};

const holdInView = ({ desk }: HoldParams) => {
  act(() => desk.setInView({ isInView: true }));
  act(() => {
    vi.advanceTimersByTime(900);
  });
};

const markedRows = () =>
  screen
    .getAllByRole('radio')
    .filter((row) => row.getAttribute('aria-checked') === 'true')
    .map((row) => row.textContent);

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('DecisionAsk', () => {
  it('opens one decision and folds the other into a line that opens it', () => {
    render(<Chat desk={createDecisionDesk()} onAnswer={vi.fn()} />);
    expect(screen.getAllByRole('group').map((card) => card.getAttribute('aria-label'))).toEqual([
      'What makes two webhooks the same event?',
    ]);
    screen.getByText('1 of 2');
    fireEvent.click(screen.getByRole('button', { name: /Push hl\/credit-once\? waits after/ }));
    expect(screen.getAllByRole('group').map((card) => card.getAttribute('aria-label'))).toEqual([
      'Push hl/credit-once?',
    ]);
  });

  it('marks with a number from the empty box and sends the mark with Enter', () => {
    const desk = createDecisionDesk();
    const onAnswer = vi.fn();
    render(<Chat desk={desk} onAnswer={onAnswer} />);
    holdInView({ desk });
    field().focus();
    fireEvent.keyDown(field(), { key: '2' });
    expect(markedRows()).toEqual(['2The invoice']);
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onAnswer).toHaveBeenCalledWith({ value: 'invoice' });
  });

  it('sends nothing on an Enter that lands just after the card came up', () => {
    const desk = createDecisionDesk();
    const onAnswer = vi.fn();
    render(<Chat desk={desk} onAnswer={onAnswer} />);
    act(() => desk.setInView({ isInView: true }));
    fireEvent.click(screen.getByRole('radio', { name: /The invoice/ }));
    act(() => {
      vi.advanceTimersByTime(700);
    });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('keeps "2 more things" a message and takes the mark away', () => {
    const desk = createDecisionDesk();
    render(<Chat desk={desk} onAnswer={vi.fn()} />);
    holdInView({ desk });
    fireEvent.keyDown(field(), { key: '2' });
    fireEvent.keyDown(field(), { key: ' ' });
    expect(field().value).toBe('2 ');
    expect(markedRows()).toEqual([]);
  });

  it('clears the mark on Esc and never answers no', () => {
    const desk = createDecisionDesk();
    const onAnswer = vi.fn();
    render(<Chat desk={desk} onAnswer={onAnswer} />);
    holdInView({ desk });
    fireEvent.keyDown(field(), { key: '1' });
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(markedRows()).toEqual([]);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('does not push on Enter, and shows no key in that button', () => {
    const desk = createDecisionDesk();
    const onAnswer = vi.fn();
    render(<Chat desk={desk} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /Push hl\/credit-once\?/ }));
    holdInView({ desk });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onAnswer).not.toHaveBeenCalled();
    expect(document.querySelector('[data-decision-key]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Push' }));
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });

  it('keeps the card, the mark and the reason when the answer fails', () => {
    const desk = createDecisionDesk();
    const { rerender } = render(<Chat desk={desk} onAnswer={vi.fn()} />);
    fireEvent.click(screen.getByRole('radio', { name: /The invoice/ }));
    rerender(<Chat desk={desk} onAnswer={vi.fn()} error="The Lead could not be reached." />);
    expect(markedRows()).toEqual(['2The invoice']);
    expect(screen.getByRole('alert').textContent).toBe('The Lead could not be reached.');
  });

  it('writes in the box when a letter is typed on the card, and gives the focus back after an answer', () => {
    const desk = createDecisionDesk();
    const { rerender } = render(<Chat desk={desk} onAnswer={vi.fn()} />);
    holdInView({ desk });
    const card = screen.getByRole('group');
    card.focus();
    fireEvent.keyDown(card, { key: 'c' });
    expect(document.activeElement).toBe(field());
    screen.getByRole('radio', { name: /The event id/ }).focus();
    rerender(<Chat desk={desk} onAnswer={vi.fn()} isAsked={false} />);
    expect(document.activeElement).toBe(field());
  });

  it('starts the wait again when another decision takes the place', () => {
    const desk = createDecisionDesk();
    const onAnswer = vi.fn();
    render(<Chat desk={desk} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /Push/ }));
    holdInView({ desk });
    fireEvent.click(screen.getByRole('button', { name: /What makes two webhooks/ }));
    fireEvent.click(screen.getByRole('radio', { name: /The event id/ }));
    act(() => desk.setInView({ isInView: true }));
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onAnswer).not.toHaveBeenCalled();
  });
});
