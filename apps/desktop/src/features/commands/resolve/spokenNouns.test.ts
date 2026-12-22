import { describe, expect, it } from 'vitest';
import { deixisOf } from './deixisOf';
import type { ObjectArgKind } from './objectArgKinds';
import { withoutKindNounOf } from './withoutKindNounOf';

const BARE: ReadonlyArray<readonly [string, ObjectArgKind]> = [
  ['il Lead', 'lead'],
  ['the lead', 'lead'],
  ['the note', 'reviewThread'],
  ['la nota', 'reviewThread'],
];

describe('a name that is only the kind of the thing', () => {
  it.each(BARE)('reads "%s" as the one in context, not as a title', (spoken, kind) => {
    expect(withoutKindNounOf({ spoken, kind, entries: [] }).isNounOnly).toBe(true);
  });

  it.each(['questo wireframe', 'this report', 'questa porta', 'this question'])(
    'reads "%s" as the thing on screen',
    (spoken) => {
      expect(deixisOf({ spoken })).toBe('screen');
    },
  );
});
