import { describe, expect, it } from 'vitest';
import { homeWordOf } from './homeWordOf';

describe('homeWordOf', () => {
  it.each(['indietro', 'torna indietro', 'back', 'go back'])(
    'leaves "%s" to the way back of the app',
    (text) => {
      expect(homeWordOf({ text })).toBeNull();
    },
  );

  it.each(['precedente', 'quella di prima', 'the previous one'])(
    'reads "%s" as the request before',
    (text) => {
      expect(homeWordOf({ text })).toBe('home.previous');
    },
  );
});
