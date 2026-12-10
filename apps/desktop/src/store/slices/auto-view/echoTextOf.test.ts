import { describe, expect, it } from 'vitest';
import { echoTextOf } from './echoTextOf';

const payload = (fields: Readonly<Record<string, unknown>>) => ({
  kind: 'user',
  text: 'Approve artifact 41 from message 12',
  facts: {},
  ...fields,
});

describe('echoTextOf', () => {
  it('shows the words the user wrote, also on a kickoff or a permission answer', () => {
    expect(echoTextOf({ payload: payload({ origin: 'system', userText: 'Fix the totals' }) })).toBe(
      'Fix the totals',
    );
    expect(echoTextOf({ payload: payload({ origin: 'permission', userText: 'Read only' }) })).toBe(
      'Read only',
    );
  });

  it.each(['system', 'permission', 'continue', 'answers', 'later-origin'])(
    'shows no generated text for a %s row',
    (origin) => {
      expect(echoTextOf({ payload: payload({ origin }) })).toBe('');
    },
  );

  it('shows the text of a typed row and of a row stored before origins', () => {
    expect(echoTextOf({ payload: payload({ origin: 'operator' }) })).toContain('Approve');
    expect(echoTextOf({ payload: payload({}) })).toContain('Approve');
  });
});
