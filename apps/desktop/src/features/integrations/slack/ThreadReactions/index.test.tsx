// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SlackReaction } from '../client';
import { ThreadReactions, type ReactionPress } from './index';

const TS = '1723456999.000100';
const EMOJI = new Map([
  ['eyes', '👀'],
  ['tada', '🎉'],
  ['rocket', '🚀'],
  ['classical_building', '🏛️'],
]);
const NAMES = new Map([
  ['U1', 'Ada'],
  ['U2', 'Omar'],
]);

afterEach(cleanup);

type DrawParams = {
  readonly reactions: ReadonlyArray<SlackReaction>;
  readonly held?: ReadonlyMap<string, boolean>;
  readonly isDisabled?: boolean;
};

const draw = ({ reactions, held, isDisabled }: DrawParams) => {
  const onPress = vi.fn<(press: ReactionPress) => void>();
  render(
    <ThreadReactions
      messageTs={TS}
      reactions={reactions}
      selfUserId="U0"
      userNames={NAMES}
      emoji={EMOJI}
      onPress={onPress}
      {...(held !== undefined && { held })}
      {...(isDisabled !== undefined && { isDisabled })}
    />,
  );
  return onPress;
};

describe('the reactions of a message', () => {
  it('draws the emoji, the count and who reacted, mine pressed', () => {
    const onPress = draw({ reactions: [{ name: 'eyes', count: 3, users: ['U0', 'U1', 'U2'] }] });

    const pill = screen.getByRole('button', { name: ':eyes: 3, You, Ada and Omar' });
    expect(pill.getAttribute('aria-pressed')).toBe('true');
    expect(pill.textContent).toBe('👀3');

    fireEvent.click(pill);
    expect(onPress).toHaveBeenCalledWith({ messageTs: TS, name: 'eyes', isOn: false });
  });

  it('joins a reaction of someone else', () => {
    const onPress = draw({ reactions: [{ name: 'eyes', count: 1, users: ['U1'] }] });

    const pill = screen.getByRole('button', { name: ':eyes: 1, Ada' });
    expect(pill.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(pill);
    expect(onPress).toHaveBeenCalledWith({ messageTs: TS, name: 'eyes', isOn: true });
  });

  it('keeps the name of a team emoji it has no picture for', () => {
    draw({ reactions: [{ name: 'northwind-ship', count: 1, users: [] }] });

    screen.getByText(':northwind-ship:');
  });

  it('shows a held press before Slack answers', () => {
    draw({
      reactions: [{ name: 'eyes', count: 1, users: ['U1'] }],
      held: new Map([['eyes', true]]),
    });

    expect(screen.getByRole('button', { name: /:eyes:/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('adds an emoji found by its name, with Enter', () => {
    const onPress = draw({ reactions: [] });

    fireEvent.click(screen.getByRole('button', { name: 'Add a reaction' }));
    const search = screen.getByRole('searchbox', { name: 'Search emoji' });
    fireEvent.change(search, { target: { value: 'building' } });
    screen.getByRole('button', { name: ':classical_building:' });
    fireEvent.keyDown(search, { key: 'Enter' });

    expect(onPress).toHaveBeenCalledWith({
      messageTs: TS,
      name: 'classical_building',
      isOn: true,
    });
    expect(screen.queryByRole('searchbox', { name: 'Search emoji' })).toBeNull();
  });

  it('says when no emoji has the name', () => {
    draw({ reactions: [] });

    fireEvent.click(screen.getByRole('button', { name: 'Add a reaction' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search emoji' }), {
      target: { value: 'qqq' },
    });

    screen.getByText('No emoji with this name');
  });

  it('takes a row of its own only when there is a reaction to show', () => {
    draw({ reactions: [] });
    expect(document.querySelector('[data-thread-reactions]')?.classList).toContain('absolute');
    cleanup();

    draw({ reactions: [{ name: 'eyes', count: 1, users: ['U1'] }] });
    expect(document.querySelector('[data-thread-reactions]')?.classList).not.toContain('absolute');
  });

  it('takes no press while a write runs', () => {
    draw({ reactions: [{ name: 'eyes', count: 1, users: ['U1'] }], isDisabled: true });

    expect(screen.getByRole('button', { name: /:eyes:/ }).hasAttribute('disabled')).toBe(true);
  });
});
