// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RunSpine } from './RunSpine';
import { SpineRing } from './SpineRing';
import { spineGeometryOf, type SpineMeasuredNode } from './spineGeometryOf';
import { spineKeyTargetOf } from './spineKeyTargetOf';
import { SPINE_STATES, type SpineState } from './spineState';
import type { SpineRowData } from './spineTypes';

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

type RowParams = {
  readonly id: string;
  readonly state?: SpineState;
  readonly lane?: 0 | 1;
  readonly parentId?: string | null;
  readonly isSettled?: boolean;
};

const rowOf = ({
  id,
  state = 'done',
  lane = 0,
  parentId = null,
  isSettled = true,
}: RowParams): SpineRowData => ({
  id,
  lane,
  parentId,
  state,
  isSettled,
  number: id,
  stateWord: WORDS[state],
  title: `Step ${id}`,
  mark: null,
  head: <span>{`Step ${id}`}</span>,
  news: <span>{WORDS[state]}</span>,
  action: state === 'needsYou' ? <button type="button">Answer</button> : null,
  story: <p>{`Story of ${id}`}</p>,
});

const ROWS: ReadonlyArray<SpineRowData> = [
  rowOf({ id: '3' }),
  rowOf({ id: '2.1', lane: 1, parentId: '2' }),
  rowOf({ id: '2', state: 'needsYou' }),
  rowOf({ id: '1', state: 'running' }),
];

type HarnessProps = {
  readonly rows?: ReadonlyArray<SpineRowData>;
  readonly onOpen?: (id: string | null) => void;
};

const Harness = ({ rows = ROWS, onOpen }: HarnessProps) => {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <RunSpine
      label="Agents of this run"
      rows={rows}
      openId={openId}
      onOpenChange={({ id }) => {
        setOpenId(id);
        onOpen?.(id);
      }}
    />
  );
};

const headOf = ({ id }: { readonly id: string }) =>
  screen.getByRole('button', { name: new RegExp(`^${id.replace('.', '\\.')} Step`) });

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

describe('RunSpine', () => {
  it('is a list of buttons that carry the state word in their name', () => {
    render(<Harness />);
    expect(screen.getByRole('list', { name: 'Agents of this run' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(ROWS.length);
    expect(screen.getByRole('button', { name: '2 Step 2, Needs you' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1 Step 1, Running' })).toBeTruthy();
  });

  it('opens a story in place and links it with aria-controls', () => {
    render(<Harness />);
    const head = headOf({ id: '2.1' });
    expect(head.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(head);
    expect(head.getAttribute('aria-expanded')).toBe('true');
    const story = document.getElementById(head.getAttribute('aria-controls') ?? '');
    expect(story?.textContent).toBe('Story of 2.1');
    expect(story?.hidden).toBe(false);
    fireEvent.click(head);
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Story of 2.1')).toBeNull();
  });

  it('keeps the action outside the row button', () => {
    render(<Harness />);
    const answer = screen.getByRole('button', { name: 'Answer' });
    expect(answer.closest('[data-spine-head]')).toBeNull();
  });

  it('draws no side bar and no warm fill on a row that asks you', () => {
    const { container } = render(<Harness />);
    expect(container.querySelector('[data-spine-rail]')).toBeNull();
    expect(container.innerHTML).not.toContain('bg-warning');
  });

  it('keeps the mark of a row and of a message on one line, and a helper one step in', () => {
    const marker: SpineRowData = { ...rowOf({ id: 'you' }), isMarker: true, title: 'You, 21:12' };
    const { container } = render(<Harness rows={[...ROWS, marker]} />);
    const insetOf = (id: string) =>
      container.querySelector<HTMLElement>(`[data-spine-row="${id}"]`)?.style.paddingLeft;
    expect([insetOf('3'), insetOf('2.1'), insetOf('you')]).toEqual(['0px', '36px', '']);
    for (const node of container.querySelectorAll('[data-spine-node]')) {
      expect(node.parentElement?.className).toContain('grid-cols-[28px_minmax(0,1fr)]');
    }
  });

  it('moves focus with the arrow keys, Home and End, one tab stop', () => {
    render(<Harness />);
    const heads = ROWS.map((row) => headOf({ id: row.id }));
    expect(heads.map((head) => head.tabIndex)).toEqual([0, -1, -1, -1]);
    const at = (index: number) => {
      const head = heads[index];
      if (head === undefined) {
        throw new Error('row missing');
      }
      return head;
    };
    at(0).focus();
    fireEvent.keyDown(at(0), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(at(1));
    expect(heads.map((head) => head.tabIndex)).toEqual([-1, 0, -1, -1]);
    fireEvent.keyDown(at(1), { key: 'End' });
    expect(document.activeElement).toBe(at(3));
    fireEvent.keyDown(at(3), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(at(3));
    fireEvent.keyDown(at(3), { key: 'Home' });
    expect(document.activeElement).toBe(at(0));
    fireEvent.keyDown(at(0), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(at(0));
  });

  it('opens on Enter click and closes on Escape', () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    const head = headOf({ id: '3' });
    head.focus();
    fireEvent.click(head);
    expect(onOpen).toHaveBeenLastCalledWith('3');
    fireEvent.keyDown(head, { key: 'Escape' });
    expect(onOpen).toHaveBeenLastCalledWith(null);
    expect(head.getAttribute('aria-expanded')).toBe('false');
  });

  it('ignores Escape when nothing is open', () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    fireEvent.keyDown(headOf({ id: '3' }), { key: 'Escape' });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('draws lane paths from the measured row positions', () => {
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function rect(this: HTMLElement) {
        const id = this.dataset.spineHead;
        const index = id === undefined ? 0 : ROWS.findIndex((row) => row.id === id);
        const top = id === undefined ? 0 : index * 40;
        return new DOMRect(0, top, 0, id === undefined ? 0 : 40);
      });
    const { container } = render(<Harness />);
    spy.mockRestore();
    expect(container.querySelectorAll('[data-spine-path="trunk"]')).toHaveLength(2);
    const lane = container.querySelector('[data-spine-path="lane"]');
    expect(lane?.getAttribute('data-spine-merged')).toBe('true');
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

  it('draws a toned lane with its token stroke', () => {
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function rect(this: HTMLElement) {
        const id = this.dataset.spineHead;
        const index = id === undefined ? 0 : ROWS.findIndex((row) => row.id === id);
        return new DOMRect(0, id === undefined ? 0 : index * 40, 0, id === undefined ? 0 : 40);
      });
    const toned = ROWS.map((row) =>
      row.lane === 1 ? { ...row, laneTone: 'build' as const } : row,
    );
    const { container } = render(
      <RunSpine label="Agents" rows={toned} openId={null} onOpenChange={() => undefined} />,
    );
    spy.mockRestore();
    const lane = container.querySelector('[data-spine-path="lane"]');
    expect(lane?.getAttribute('data-spine-tone')).toBe('build');
    expect(lane?.getAttribute('class')).toContain('stroke-agent-build');
  });

  it('draws a marker as a dot row that the keys skip', () => {
    const marker: SpineRowData = {
      ...rowOf({ id: 'you' }),
      isMarker: true,
      title: 'You, 21:12, Fix the Harborline export',
    };
    const rows = [...ROWS.slice(0, 1), marker, ...ROWS.slice(1)];
    const { container } = render(<Harness rows={rows} />);
    expect(container.querySelectorAll('[data-spine-marker]')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /You/ })).toBeNull();
    fireEvent.keyDown(headOf({ id: '3' }), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(headOf({ id: '2.1' }));
    fireEvent.keyDown(headOf({ id: '2.1' }), { key: 'End' });
    expect(document.activeElement).toBe(headOf({ id: '1' }));
  });

  it('wraps each head in the menu the caller provides', () => {
    const opened: Array<string> = [];
    render(
      <RunSpine
        label="Agents"
        rows={[rowOf({ id: 'a' }), rowOf({ id: 'b' })]}
        openId={null}
        onOpenChange={() => undefined}
        withMenu={({ id, children }) =>
          children({
            onContextMenu: () => opened.push(id),
            onKeyDown: () => undefined,
          })
        }
      />,
    );
    const second = document.querySelectorAll('[data-spine-head]')[1];
    if (second === undefined) {
      throw new Error('the spine shows fewer than two heads');
    }
    fireEvent.contextMenu(second);
    expect(opened).toEqual(['b']);
  });
});
