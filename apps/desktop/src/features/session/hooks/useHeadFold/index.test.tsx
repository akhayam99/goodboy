// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { DURATION_BASE_MS, DURATION_QUICK_MS } from '@goodboy/ui';
import { useHeadFold } from '.';

const OPEN_PX = 104;
const FOLDED_PX = 40;
const HALFWAY_PX = 70;

type Keyframe = Readonly<Record<string, string>>;

type Timing = {
  readonly duration: number;
};

type Move = {
  onfinish: (() => void) | null;
  readonly cancel: ReturnType<typeof vi.fn>;
  readonly keyframes: ReadonlyArray<Keyframe>;
  readonly timing: Timing;
};

type FakeHead = {
  readonly head: HTMLElement;
  readonly animate: ReturnType<typeof vi.fn>;
  readonly moves: Array<Move>;
  readonly setOverride: (params: { readonly px: number | null }) => void;
};

const headOf = (): FakeHead => {
  const head = document.createElement('div');
  const moves: Array<Move> = [];
  let override: number | null = null;
  Object.defineProperty(head, 'offsetHeight', {
    get: () => override ?? (head.getAttribute('data-head-fold') === 'folded' ? FOLDED_PX : OPEN_PX),
    configurable: true,
  });
  head.getBoundingClientRect = () => new DOMRect(0, 0, 800, 0);
  const animate = vi.fn((keyframes: ReadonlyArray<Keyframe>, timing: Timing) => {
    const move: Move = { onfinish: null, cancel: vi.fn(), keyframes, timing };
    moves.push(move);
    return move;
  });
  Object.defineProperty(head, 'animate', { value: animate, configurable: true });
  return {
    head,
    animate,
    moves,
    setOverride: ({ px }) => {
      override = px;
    },
  };
};

const mountFold = ({ head }: Pick<FakeHead, 'head'>) =>
  renderHook(() => useHeadFold({ headRef: { current: head } })).result.current;

type CallParams = {
  readonly fake: FakeHead;
  readonly index: number;
};

const moveOf = ({ fake, index }: CallParams): Move => {
  const move = fake.moves[index];
  if (move === undefined) {
    throw new Error(`no move ${index}`);
  }
  return move;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useHeadFold', () => {
  it('moves the band height, clipped, from the height it had to the height it takes', () => {
    const fake = headOf();
    const fold = mountFold({ head: fake.head });

    fold.setFolded({ isFolded: true });

    expect(moveOf({ fake, index: 0 }).keyframes).toEqual([
      { height: `${OPEN_PX}px`, overflow: 'clip' },
      { height: `${FOLDED_PX}px`, overflow: 'clip' },
    ]);
  });

  it('folds over the quick token and opens over the base token', () => {
    const fake = headOf();
    const fold = mountFold({ head: fake.head });

    fold.setFolded({ isFolded: true });
    fold.setFolded({ isFolded: false });

    expect(moveOf({ fake, index: 0 }).timing.duration).toBe(DURATION_QUICK_MS);
    expect(moveOf({ fake, index: 1 }).timing.duration).toBe(DURATION_BASE_MS);
  });

  it('never animates a flip that changes nothing', () => {
    const fake = headOf();
    const fold = mountFold({ head: fake.head });

    fold.setFolded({ isFolded: false });
    fake.setOverride({ px: OPEN_PX });
    fold.setFolded({ isFolded: true });

    expect(fake.animate).not.toHaveBeenCalled();
    expect(fake.head.getAttribute('data-head-fold')).toBe('folded');
  });

  it('flips with no move when motion is reduced', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const fake = headOf();
    const fold = mountFold({ head: fake.head });

    fold.setFolded({ isFolded: true });

    expect(fake.animate).not.toHaveBeenCalled();
    expect(fake.head.getAttribute('data-head-fold')).toBe('folded');
  });

  it('cancels a move still running when the head flips back, and keeps the room it gave', () => {
    const fake = headOf();
    const fold = mountFold({ head: fake.head });

    fold.setFolded({ isFolded: true });
    expect(fold.roomOf()).toBe(OPEN_PX - FOLDED_PX);
    fold.setFolded({ isFolded: false });

    expect(fake.moves[0]?.cancel).toHaveBeenCalledTimes(1);
    expect(fold.roomOf()).toBe(OPEN_PX - FOLDED_PX);
  });

  it('reads the room from the open height while the band is halfway through a move', () => {
    const fake = headOf();
    const fold = mountFold({ head: fake.head });
    fold.setFolded({ isFolded: true });
    fold.setFolded({ isFolded: false });

    fake.setOverride({ px: HALFWAY_PX });
    expect(fold.roomOf()).toBe(OPEN_PX - FOLDED_PX);

    fake.moves[1]?.onfinish?.();
    expect(fold.roomOf()).toBe(HALFWAY_PX - FOLDED_PX);
  });
});
