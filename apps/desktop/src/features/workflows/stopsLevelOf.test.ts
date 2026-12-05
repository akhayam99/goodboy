import { describe, expect, it } from 'vitest';
import { stopsLevelOf } from './stopsLevelOf';

describe('stopsLevelOf', () => {
  it('gives one level when workflows and the Lead stop at the same point', () => {
    expect(stopsLevelOf({ autonomy: 4, autoLevel: 4 })).toEqual({
      kind: 'same',
      level: 4,
    });
  });

  it('keeps both levels when they differ, so nothing changes until you pick', () => {
    expect(stopsLevelOf({ autonomy: 1, autoLevel: 3 })).toEqual({
      kind: 'split',
      workflow: 1,
      lead: 3,
    });
  });

  it('reads a value never saved as the default runs use today', () => {
    expect(stopsLevelOf({ autonomy: null, autoLevel: null })).toEqual({
      kind: 'split',
      workflow: 1,
      lead: 3,
    });
    expect(stopsLevelOf({ autonomy: 3, autoLevel: null })).toEqual({
      kind: 'same',
      level: 3,
    });
    expect(stopsLevelOf({ autonomy: null, autoLevel: 1 })).toEqual({
      kind: 'same',
      level: 1,
    });
  });
});
