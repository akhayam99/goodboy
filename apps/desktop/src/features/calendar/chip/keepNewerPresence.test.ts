import type { CallPresenceSnapshot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { keepNewerPresence } from './keepNewerPresence';

type SnapshotParams = {
  readonly revision: number;
};

const snapshotOf = ({ revision }: SnapshotParams): CallPresenceSnapshot => ({
  revision,
  isWatching: true,
  families: [],
});

describe('keepNewerPresence', () => {
  it('takes the first snapshot and any higher revision', () => {
    expect(keepNewerPresence({ held: null, incoming: snapshotOf({ revision: 4 }) })).toEqual(
      snapshotOf({ revision: 4 }),
    );
    expect(
      keepNewerPresence({
        held: snapshotOf({ revision: 4 }),
        incoming: snapshotOf({ revision: 5 }),
      }),
    ).toEqual(snapshotOf({ revision: 5 }));
  });

  it('drops a late older snapshot and a repeat of the same revision', () => {
    const held = snapshotOf({ revision: 6 });

    expect(keepNewerPresence({ held, incoming: snapshotOf({ revision: 5 }) })).toBe(held);
    expect(keepNewerPresence({ held, incoming: snapshotOf({ revision: 6 }) })).toBe(held);
  });
});
