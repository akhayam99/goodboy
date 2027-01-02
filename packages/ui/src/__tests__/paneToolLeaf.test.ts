import { describe, expect, it } from 'vitest';
import { PANE_LIMITS } from '../pane/paneLimits';
import { paneFitOf } from '../pane/paneFitOf';
import { paneInsertBeside } from '../pane/paneInsertBeside';
import { paneInsertToolBeside } from '../pane/paneInsertToolBeside';
import { paneLeavesOf } from '../pane/paneLeavesOf';
import { paneNormalized } from '../pane/paneNormalized';
import { paneRectsOf } from '../pane/paneRectsOf';
import { paneRemove } from '../pane/paneRemove';
import { paneRemoveTool } from '../pane/paneRemoveTool';
import { paneReplace } from '../pane/paneReplace';
import { paneSwap } from '../pane/paneSwap';
import { paneToolsOf } from '../pane/paneToolsOf';
import { paneWithWeights } from '../pane/paneWithWeights';
import type { PaneNode } from '../pane/paneTree';

const session = (id: string): PaneNode => ({ kind: 'leaf', id });

const pair = (): PaneNode =>
  paneInsertBeside({ tree: session('a'), anchorId: 'a', id: 'b', side: 'right' });

const between = (): PaneNode =>
  paneInsertToolBeside({ tree: pair(), anchorId: 'a', key: 'terminal', side: 'right' });

const WIDE = { width: 1800, height: 900 };

describe('pane tool leaf', () => {
  it('puts a tool leaf between two sessions as one row of three', () => {
    const tree = between();
    expect(tree.kind === 'split' && tree.axis).toBe('row');
    expect(tree.kind === 'split' && tree.children.map((child) => child.kind)).toEqual([
      'leaf',
      'tool',
      'leaf',
    ]);
  });

  it('lists sessions and tools apart', () => {
    const tree = between();
    expect(paneLeavesOf({ tree }).map((leaf) => leaf.id)).toEqual(['a', 'b']);
    expect(paneToolsOf({ tree }).map((leaf) => leaf.key)).toEqual(['terminal']);
  });

  it('gives the tool leaf its own rect, marked as a tool', () => {
    const rects = paneRectsOf({ tree: between(), ...WIDE });
    expect(rects.map((rect) => [rect.id, rect.isTool])).toEqual([
      ['a', false],
      ['terminal', true],
      ['b', false],
    ]);
  });

  it('removes a tool leaf and collapses to the sessions', () => {
    const tree = paneRemoveTool({ tree: between(), key: 'terminal' });
    expect(tree).toEqual(pair());
  });

  it('removes a session and keeps the tool leaf', () => {
    const tree = paneRemove({ tree: between(), id: 'b' });
    expect(tree === null ? [] : paneToolsOf({ tree }).map((leaf) => leaf.key)).toEqual([
      'terminal',
    ]);
    expect(tree === null ? [] : paneLeavesOf({ tree }).map((leaf) => leaf.id)).toEqual(['a']);
  });

  it('never removes a tool by a session id', () => {
    const tree = paneRemove({ tree: between(), id: 'terminal' });
    expect(tree).toEqual(between());
  });

  it('flattens a same-axis split that holds a tool leaf', () => {
    const nested: PaneNode = {
      kind: 'split',
      axis: 'row',
      weights: [0.5, 0.5],
      children: [
        session('a'),
        {
          kind: 'split',
          axis: 'row',
          weights: [0.5, 0.5],
          children: [{ kind: 'tool', key: 'browser' }, session('b')],
        },
      ],
    };
    const flat = paneNormalized({ node: nested });
    expect(flat.kind === 'split' && flat.children).toHaveLength(3);
  });

  it('swaps a session with a tool leaf in place', () => {
    const tree = paneSwap({ tree: between(), first: 'a', second: 'terminal' });
    expect(tree.kind === 'split' && tree.children.map((child) => child.kind)).toEqual([
      'tool',
      'leaf',
      'leaf',
    ]);
  });

  it('replaces a session leaf by another session', () => {
    const tree = paneReplace({ tree: between(), from: 'b', to: 'c' });
    expect(paneLeavesOf({ tree }).map((leaf) => leaf.id)).toEqual(['a', 'c']);
    expect(paneToolsOf({ tree })).toHaveLength(1);
  });
});

describe('pane tool leaf limits', () => {
  it('fits a tool leaf between two sessions when the row has room', () => {
    expect(paneFitOf({ tree: between(), ...WIDE })).toBe('fits');
  });

  it('allows four sessions and a guest when the room is there', () => {
    const grid = paneInsertBeside({
      tree: paneInsertBeside({
        tree: paneInsertBeside({
          tree: paneInsertBeside({ tree: session('a'), anchorId: 'a', id: 'b', side: 'right' }),
          anchorId: 'a',
          id: 'c',
          side: 'bottom',
        }),
        anchorId: 'b',
        id: 'd',
        side: 'bottom',
      }),
      anchorId: 'a',
      id: 'e',
      side: 'right',
    });
    expect(paneLeavesOf({ tree: grid })).toHaveLength(5);
    const four = paneRemove({ tree: grid, id: 'e' });
    expect(four).not.toBeNull();
    const withGuest =
      four === null
        ? grid
        : paneInsertToolBeside({ tree: four, anchorId: 'a', key: 'terminal', side: 'left' });
    expect(paneFitOf({ tree: withGuest, width: 3000, height: 1600 })).toBe('fits');
  });

  it('refuses a fourth cell in a row once a guest is in it', () => {
    expect(paneFitOf({ tree: between(), width: 4000, height: 2000 })).toBe('fits');
    const four = paneInsertBeside({ tree: between(), anchorId: 'b', id: 'c', side: 'right' });
    expect(paneFitOf({ tree: four, width: 4000, height: 2000 })).toBe('rowFull');
  });

  it('refuses a column of three when a guest is one of them', () => {
    const column = paneInsertToolBeside({
      tree: paneInsertBeside({ tree: session('a'), anchorId: 'a', id: 'b', side: 'bottom' }),
      anchorId: 'b',
      key: 'terminal',
      side: 'bottom',
    });
    expect(paneFitOf({ tree: column, width: 4000, height: 4000 })).toBe('columnFull');
  });

  it('refuses a third guest', () => {
    const two = paneInsertToolBeside({
      tree: between(),
      anchorId: 'b',
      key: 'browser',
      side: 'bottom',
    });
    expect(paneFitOf({ tree: two, width: 4000, height: 2000 })).toBe('fits');
    const three = paneInsertToolBeside({
      tree: two,
      anchorId: 'a',
      key: 'terminal:2',
      side: 'bottom',
    });
    expect(paneFitOf({ tree: three, width: 4000, height: 2000 })).toBe('guestsFull');
  });

  it('lets a guest be smaller than a session, down to 320 by 200', () => {
    const room = 600;
    const column = paneWithWeights({
      tree: paneInsertToolBeside({
        tree: session('a'),
        anchorId: 'a',
        key: 'terminal',
        side: 'bottom',
      }),
      path: [],
      weights: [(room - 8 - 200) / (room - 8), 200 / (room - 8)],
    });
    expect(paneFitOf({ tree: column, width: 900, height: room })).toBe('fits');
    expect(paneFitOf({ tree: column, width: 900, height: 320 + 8 + 200 })).toBe('fits');
    expect(paneFitOf({ tree: column, width: 900, height: 320 + 8 + 180 })).toBe('short');
    const wide = 400 + PANE_LIMITS.gapPx + 320;
    const row = paneWithWeights({
      tree: paneInsertToolBeside({
        tree: session('a'),
        anchorId: 'a',
        key: 'terminal',
        side: 'right',
      }),
      path: [],
      weights: [400 / (wide - 8), 320 / (wide - 8)],
    });
    expect(paneFitOf({ tree: row, width: wide, height: 600 })).toBe('fits');
    expect(paneFitOf({ tree: row, width: wide - 20, height: 600 })).toBe('narrow');
  });
});
