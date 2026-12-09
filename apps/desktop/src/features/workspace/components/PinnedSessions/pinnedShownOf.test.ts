import { describe, expect, it } from 'vitest';
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { sessionFixture } from '../../../../__tests__/helpers/actionFixtures';
import { PINNED_SHOWN_LIMIT, pinnedShownOf } from './pinnedShownOf';

const sessionOf = (id: string): Session =>
  sessionFixture({ id: brandId<SessionId>({ value: id }) });

describe('pinnedShownOf', () => {
  it('shows every pinned session under the limit', () => {
    const pinned = [sessionOf('a'), sessionOf('b')];
    const { shown, hiddenCount } = pinnedShownOf({ pinned, current: null });
    expect(shown.map((entry) => entry.session.id)).toEqual(['a', 'b']);
    expect(hiddenCount).toBe(0);
  });

  it('counts what the limit hides', () => {
    const pinned = Array.from({ length: PINNED_SHOWN_LIMIT + 3 }, (_, i) => sessionOf(`p${i}`));
    const { shown, hiddenCount } = pinnedShownOf({ pinned, current: null });
    expect(shown).toHaveLength(PINNED_SHOWN_LIMIT);
    expect(hiddenCount).toBe(3);
  });

  it('adds the open session as a guest when it is not pinned', () => {
    const { shown } = pinnedShownOf({ pinned: [sessionOf('a')], current: sessionOf('z') });
    expect(shown.map((entry) => [entry.session.id, entry.isGuest])).toEqual([
      ['a', false],
      ['z', true],
    ]);
  });

  it('keeps an open pinned session in view past the limit', () => {
    const pinned = Array.from({ length: PINNED_SHOWN_LIMIT + 2 }, (_, i) => sessionOf(`p${i}`));
    const last = pinned[pinned.length - 1] ?? sessionOf('none');
    const { shown } = pinnedShownOf({ pinned, current: last });
    expect(shown.map((entry) => entry.session.id)).toContain(last.id);
    expect(shown.every((entry) => !entry.isGuest)).toBe(true);
  });
});
