// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SpineRing } from './SpineRing';
import { spineGeometryOf, type SpineMeasuredNode } from './spineGeometryOf';
import { spineKeyTargetOf } from './spineKeyTargetOf';
import { SPINE_STATES, type SpineState } from './spineState';

afterEach(cleanup);

const WORDS: Record<SpineState, string> = {
  done: 'Done',
  failed: 'Failed',
  needsYou: 'Needs you',
  running: 'Running',
  queued: 'Queued',
  refused: 'Refused',
  stopped: 'Stopped',
  blocked: 'Blocked',
  needsApproval: 'Needs approval',
  skipped: 'Skipped',
  paused: 'Paused',
  timedOut: 'Timed out',
};

describe('SpineRing', () => {
  it.each(SPINE_STATES)('draws %s with its accessible label', (state) => {
    render(<SpineRing state={state} label={WORDS[state]} />);
    const ring = screen.getByRole('img', { name: WORDS[state] });
    expect(ring.getAttribute('data-spine-ring')).toBe(state);
    expect(ring.textContent).toBe('');
  });

  it('hides itself from the reader without a label', () => {
    const { container } = render(<SpineRing state="done" />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });

  it('spins when motion is allowed', () => {
    const { container } = render(<SpineRing state="running" />);
    expect(container.querySelector('[data-spine-turning] animateTransform')).not.toBeNull();
  });

  it('stays still under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { container } = render(<SpineRing state="running" />);
    vi.unstubAllGlobals();
    expect(container.querySelector('[data-spine-ring="running"]')).not.toBeNull();
    expect(container.querySelector('[data-spine-turning]')).toBeNull();
    expect(container.querySelector('animateTransform')).toBeNull();
  });

  it('never spins a settled ring', () => {
    const { container } = render(<SpineRing state="done" />);
    expect(container.querySelector('[data-spine-turning]')).toBeNull();
  });
});

describe('spineGeometryOf', () => {
  const nodeOf = ({
    id,
    y,
    lane = 0,
    parentId = null,
    isSettled = true,
    state = 'done',
  }: {
    readonly id: string;
    readonly y: number;
    readonly lane?: 0 | 1;
    readonly parentId?: string | null;
    readonly isSettled?: boolean;
    readonly state?: SpineState;
  }): SpineMeasuredNode => ({ id, y, lane, parentId, isSettled, state });

  it('joins the top level rows with one trunk segment each', () => {
    const paths = spineGeometryOf({
      nodes: [nodeOf({ id: 'c', y: 20 }), nodeOf({ id: 'b', y: 60 }), nodeOf({ id: 'a', y: 100 })],
    });
    expect(paths.filter((path) => path.kind === 'trunk')).toHaveLength(2);
    expect(paths.filter((path) => path.kind === 'lane')).toHaveLength(0);
  });

  it('keeps a lane open while a child is not settled', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'c', y: 20 }),
        nodeOf({ id: 'b.2', y: 60, lane: 1, parentId: 'b', isSettled: false, state: 'running' }),
        nodeOf({ id: 'b.1', y: 100, lane: 1, parentId: 'b' }),
        nodeOf({ id: 'b', y: 140 }),
        nodeOf({ id: 'a', y: 180 }),
      ],
    });
    const lane = paths.find((path) => path.kind === 'lane');
    expect(lane?.isMerged).toBe(false);
    expect(lane?.d).toBe('M20 140 C20 120 48 126 48 100 L48 60');
  });

  it('merges a lane back when every child is settled', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'c', y: 20 }),
        nodeOf({ id: 'b.2', y: 60, lane: 1, parentId: 'b' }),
        nodeOf({ id: 'b.1', y: 100, lane: 1, parentId: 'b' }),
        nodeOf({ id: 'b', y: 140 }),
      ],
    });
    const lane = paths.find((path) => path.kind === 'lane');
    expect(lane?.isMerged).toBe(true);
    expect(lane?.d).toBe('M20 140 C20 120 48 126 48 100 L48 60 C48 48 20 48 20 34');
  });

  it('forks downward when the children follow the parent', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'b', y: 20 }),
        nodeOf({ id: 'b.1', y: 60, lane: 1, parentId: 'b', isSettled: false }),
        nodeOf({ id: 'b.2', y: 100, lane: 1, parentId: 'b', isSettled: false }),
        nodeOf({ id: 'a', y: 140 }),
      ],
    });
    expect(paths.find((path) => path.kind === 'lane')?.d).toBe('M20 20 C20 40 48 34 48 60 L48 100');
  });

  it('ends the fork curve one row from the parent however far the first child is', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'b', y: 20 }),
        nodeOf({ id: 'b.1', y: 300, lane: 1, parentId: 'b', isSettled: false }),
        nodeOf({ id: 'b.2', y: 340, lane: 1, parentId: 'b', isSettled: false }),
        nodeOf({ id: 'a', y: 380 }),
      ],
    });
    expect(paths.find((path) => path.kind === 'lane')?.d).toBe(
      'M20 20 C20 40 48 34 48 60 L48 300 L48 340',
    );
  });

  it('dashes the trunk next to a queued row', () => {
    const paths = spineGeometryOf({
      nodes: [nodeOf({ id: 'b', y: 20, state: 'queued' }), nodeOf({ id: 'a', y: 60 })],
    });
    expect(paths[0]?.isDashed).toBe(true);
  });

  it('tints a lane by the tone of its first agent', () => {
    const nodes: ReadonlyArray<SpineMeasuredNode> = [
      { id: 'b', lane: 1, parentId: 'a', state: 'done', isSettled: true, laneTone: 'check', y: 20 },
      { id: 'a', lane: 0, parentId: null, state: 'done', isSettled: true, y: 60 },
      { id: 'c', lane: 0, parentId: null, state: 'done', isSettled: true, y: 100 },
    ];
    const paths = spineGeometryOf({ nodes });
    expect(paths.filter((path) => path.kind === 'lane').map((path) => path.tone)).toEqual([
      'check',
    ]);
    expect(paths.filter((path) => path.kind === 'trunk').every((path) => path.tone === null)).toBe(
      true,
    );
  });
});

describe('spineKeyTargetOf', () => {
  it('maps keys to row indexes and stops at the ends', () => {
    expect(spineKeyTargetOf({ key: 'ArrowDown', index: 3, count: 4 })).toBe(3);
    expect(spineKeyTargetOf({ key: 'ArrowUp', index: 0, count: 4 })).toBe(0);
    expect(spineKeyTargetOf({ key: 'Home', index: 2, count: 4 })).toBe(0);
    expect(spineKeyTargetOf({ key: 'End', index: 1, count: 4 })).toBe(3);
    expect(spineKeyTargetOf({ key: 'a', index: 1, count: 4 })).toBeNull();
    expect(spineKeyTargetOf({ key: 'End', index: 0, count: 0 })).toBeNull();
  });
});
