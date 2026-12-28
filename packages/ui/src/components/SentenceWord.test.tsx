// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SentenceWord } from './SentenceWord';

afterEach(cleanup);

describe('SentenceWord', () => {
  it('is a button named by its word that says whether its list is open', () => {
    const onPress = vi.fn();
    const { rerender } = render(
      <SentenceWord isExpanded={false} onPress={onPress}>
        at work
      </SentenceWord>,
    );
    const word = screen.getByRole('button', { name: 'at work', expanded: false });
    fireEvent.click(word);
    expect(onPress).toHaveBeenCalledTimes(1);

    rerender(
      <SentenceWord isExpanded ariaControls="list" onPress={onPress}>
        at work
      </SentenceWord>,
    );
    const open = screen.getByRole('button', { name: 'at work', expanded: true });
    expect(open.getAttribute('aria-controls')).toBe('list');
  });

  it('shows its card on keyboard focus and still takes the press', () => {
    const onPress = vi.fn();
    render(
      <SentenceWord card={{ title: 'Scribe', sub: '3h ago', facts: [] }} onPress={onPress}>
        New reply
      </SentenceWord>,
    );
    const word = screen.getByRole('button', { name: 'New reply' });
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => word.focus());
    expect(screen.getByTestId('fact-card').textContent).toContain('Scribe');

    fireEvent.click(word);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes no second press while it is busy', () => {
    const onPress = vi.fn();
    render(
      <SentenceWord isBusy onPress={onPress}>
        join it
      </SentenceWord>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'join it' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
