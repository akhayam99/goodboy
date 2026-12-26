// @vitest-environment happy-dom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ChoiceRows, type ChoiceRowOption } from '../components/ChoiceRows';
import { DecisionCard } from '../components/DecisionCard';
import { FoldLine } from '../components/FoldLine';

const OPTIONS: ReadonlyArray<ChoiceRowOption> = [
  { value: 'event', label: 'The event id', isRecommended: true },
  { value: 'invoice', label: 'The invoice' },
  { value: 'other', label: 'Something else' },
];

afterEach(cleanup);

type RowsProps = {
  readonly start: string | null;
};

const Rows = ({ start }: RowsProps) => {
  const [value, setValue] = useState<string | null>(start);
  return (
    <ChoiceRows
      ariaLabel="What makes two webhooks the same event?"
      options={OPTIONS}
      value={value}
      onChange={(next) => setValue(next.value)}
    />
  );
};

const marked = () =>
  screen
    .getAllByRole('radio')
    .filter((row) => row.getAttribute('aria-checked') === 'true')
    .map((row) => row.textContent);

describe('DecisionCard', () => {
  it('is a group named by its question, and says who asks and why it failed', () => {
    render(
      <DecisionCard
        asker="The Lead asks"
        question="Approve the plan?"
        count="1 of 2"
        error="The plan changed in another window."
      />,
    );
    const card = screen.getByRole('group', { name: 'Approve the plan?' });
    expect(card.textContent).toContain('The Lead asks');
    expect(card.textContent).toContain('1 of 2');
    expect(screen.getByRole('alert').textContent).toBe('The plan changed in another window.');
  });

  it('takes focus from code and stays out of the tab order', () => {
    render(<DecisionCard asker="The Lead asks" question="Approve the plan?" />);
    const card = screen.getByRole('group');
    expect(card.getAttribute('tabindex')).toBe('-1');
    card.focus();
    expect(document.activeElement).toBe(card);
  });
});

describe('ChoiceRows', () => {
  it('starts with no mark when nothing is chosen, and the first row takes the tab', () => {
    render(<Rows start={null} />);
    expect(marked()).toEqual([]);
    expect(screen.getAllByRole('radio').map((row) => row.getAttribute('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
    ]);
  });

  it('marks a row on a click and moves the mark and the focus with the arrows', () => {
    render(<Rows start="event" />);
    fireEvent.click(screen.getByRole('radio', { name: /The invoice/ }));
    expect(marked()).toEqual(['2The invoice']);
    fireEvent.keyDown(screen.getByRole('radio', { name: /The invoice/ }), { key: 'ArrowDown' });
    expect(marked()).toEqual(['3Something else']);
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: /Something else/ }));
    fireEvent.keyDown(screen.getByRole('radio', { name: /Something else/ }), { key: 'Home' });
    expect(marked()).toEqual(['1The event idRecommended']);
  });
});

describe('FoldLine', () => {
  it('is a plain line when there is nothing to open', () => {
    render(<FoldLine glyph={null}>You approved plan 2</FoldLine>);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens and folds its body, with the action beside the line and not inside it', () => {
    const onToggle = vi.fn();
    const onUndo = vi.fn();
    render(
      <FoldLine
        glyph={null}
        isOpen
        onSelect={onToggle}
        body="The Lead asked before the plan."
        actions={
          <button type="button" onClick={onUndo}>
            Undo
          </button>
        }
      >
        The event id
      </FoldLine>,
    );
    const line = screen.getByRole('button', { name: 'The event id' });
    expect(line.getAttribute('aria-expanded')).toBe('true');
    screen.getByText('The Lead asked before the plan.');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.click(line);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
