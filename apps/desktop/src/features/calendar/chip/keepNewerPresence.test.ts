import type { CallPresenceSnapshot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { keepNewerPresence } from './keepNewerPresence';

const snapshotOf = (revision: number): CallPresenceSnapshot => ({
  revision,
  isWatching: true,
  families: [],
});

describe('keepNewerPresence', () => {
  it('takes the first snapshot and any higher revision', () => {
    expect(keepNewerPresence({ held: null, incoming: snapshotOf(4) })).toEqual(snapshotOf(4));
    expect(keepNewerPresence({ held: snapshotOf(4), incoming: snapshotOf(5) })).toEqual(
      snapshotOf(5),
    );
  });

  it('drops a late older snapshot and a repeat of the same revision', () => {
    const held = snapshotOf(6);

    expect(keepNewerPresence({ held, incoming: snapshotOf(5) })).toBe(held);
    expect(keepNewerPresence({ held, incoming: snapshotOf(6) })).toBe(held);
  });
});
