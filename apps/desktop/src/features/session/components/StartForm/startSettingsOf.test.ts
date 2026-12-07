import { describe, expect, it } from 'vitest';
import type { StartFormKind } from './startFormKinds';
import { startSettingsOf } from './startSettingsOf';

const NODES = {
  where: 'where',
  level: 'level',
  limit: 'limit',
  guidance: 'guidance',
};

type KeysParams = {
  readonly kind: StartFormKind | null;
};

const keysOf = ({ kind }: KeysParams): ReadonlyArray<string> =>
  startSettingsOf({ kind, nodes: NODES, changed: [] }).map((item) => item.key);

describe('startSettingsOf', () => {
  it('gives every kind that limits the same chip order, with one level chip', () => {
    const expected = ['where', 'level', 'limit', 'guidance'];
    expect(keysOf({ kind: null })).toEqual(expected);
    expect(keysOf({ kind: 'lead' })).toEqual(expected);
    expect(keysOf({ kind: 'preset' })).toEqual(expected);
  });

  it('has no replies setting, which stays in Settings', () => {
    expect(keysOf({ kind: 'lead' })).not.toContain('replies');
  });

  it('marks the changed settings', () => {
    const items = startSettingsOf({ kind: 'lead', nodes: NODES, changed: ['limit'] });

    expect(items.filter((item) => item.isChanged).map((item) => item.key)).toEqual(['limit']);
  });
});
