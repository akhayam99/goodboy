// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DECISION_CARDS_SCENES } from './decision-cards';

afterEach(cleanup);

describe('decision cards', () => {
  it('draws every kind as one group with its question, who asks and its verb', () => {
    const Scene = DECISION_CARDS_SCENES['decision-cards'];
    render(<Scene />);
    expect(screen.getAllByRole('group')).toHaveLength(10);
    screen.getByRole('group', { name: 'Run this command?' });
    screen.getByRole('button', { name: 'Approve and build' });
  });

  it('shows no key on a push and on money', () => {
    const Scene = DECISION_CARDS_SCENES['decision-cards-360'];
    render(<Scene />);
    for (const name of ['Force push', 'Raise and continue']) {
      expect(screen.getByRole('button', { name }).querySelector('[data-decision-key]')).toBeNull();
    }
  });

  it('marks a row and turns the verb on', () => {
    const Scene = DECISION_CARDS_SCENES['decision-cards'];
    render(<Scene />);
    const answer = screen.getByRole('button', { name: 'Answer' });
    expect(answer.hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /The invoice and the amount/ }));
    expect(answer.hasAttribute('disabled')).toBe(false);
  });
});
