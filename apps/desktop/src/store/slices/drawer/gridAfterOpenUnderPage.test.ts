import { brandId } from '@goodboy/types';
import type { SessionId } from '@goodboy/types';
import type { DockFloatParams } from '@goodboy/ui';
import { describe, expect, it, vi } from 'vitest';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { gridAfterOpenUnderPage } from './gridAfterOpenUnderPage';
import { EMPTY_DRAWER_GRID, type DrawerGrid, type OpenDrawer } from './state';

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });

const TERMINAL: OpenDrawer = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'term-1' }) },
};
const BROWSER: OpenDrawer = { kind: 'browser', sessionId: null, payload: null };
const MONITORING: OpenDrawer = { kind: 'monitoring', sessionId: null, payload: null };
const ASK: OpenDrawer = { kind: 'ask', sessionId: SESSION_ID, payload: null };

const floatsAlways = () => true;
const floatsNever = () => false;

type KindsParams = {
  readonly grid: DrawerGrid;
};

const columnKinds = ({ grid }: KindsParams): ReadonlyArray<ReadonlyArray<string>> =>
  grid.columns.map((column) => column.map((panel) => panel.kind));

describe('opening a tool that would cover the page', () => {
  it('opens the Terminal under the page when it would float', () => {
    const grid = gridAfterOpenUnderPage({
      grid: EMPTY_DRAWER_GRID,
      entry: TERMINAL,
      floats: floatsAlways,
    });

    expect(grid.bottom?.keys).toEqual(['terminal']);
    expect(grid.focus).toEqual({ at: 'tool', kind: 'terminal' });
  });

  it('opens the Browser under the page, below the Terminal that is already there', () => {
    const first = gridAfterOpenUnderPage({
      grid: EMPTY_DRAWER_GRID,
      entry: TERMINAL,
      floats: floatsAlways,
    });

    const grid = gridAfterOpenUnderPage({ grid: first, entry: BROWSER, floats: floatsAlways });

    expect(grid.bottom?.keys).toEqual(['terminal', 'browser']);
  });

  it('opens the Terminal beside the page when it fits', () => {
    const grid = gridAfterOpenUnderPage({
      grid: EMPTY_DRAWER_GRID,
      entry: TERMINAL,
      floats: floatsNever,
    });

    expect(columnKinds({ grid })).toEqual([['terminal']]);
    expect(grid.bottom).toBeUndefined();
  });

  it('opens beside the page when the dock is not measured', () => {
    const grid = gridAfterOpenUnderPage({ grid: EMPTY_DRAWER_GRID, entry: BROWSER });

    expect(columnKinds({ grid })).toEqual([['browser']]);
  });

  it('asks about the columns the dock would have, with the new tool in them', () => {
    const floats = vi.fn((params: DockFloatParams) => params.columns.length > 1);

    const grid = gridAfterOpenUnderPage({
      grid: gridAfterOpenUnderPage({ grid: EMPTY_DRAWER_GRID, entry: BROWSER, floats }),
      entry: TERMINAL,
      floats,
    });

    expect(floats).toHaveBeenLastCalledWith({
      columns: [
        [expect.objectContaining({ key: 'browser', sizing: 'tool' })],
        [expect.objectContaining({ key: 'terminal', sizing: 'tool' })],
      ],
    });
    expect(columnKinds({ grid })).toEqual([['browser'], ['terminal']]);
    expect(grid.bottom?.keys).toEqual(['terminal']);
  });

  it('keeps Monitor and Ask in the tool column, which stacks and never covers', () => {
    const grid = gridAfterOpenUnderPage({
      grid: gridAfterOpenUnderPage({
        grid: EMPTY_DRAWER_GRID,
        entry: MONITORING,
        floats: floatsAlways,
      }),
      entry: ASK,
      floats: floatsAlways,
    });

    expect(columnKinds({ grid })).toEqual([['monitoring', 'ask']]);
    expect(grid.bottom).toBeUndefined();
  });

  it('leaves a tool that is already open where it is', () => {
    const beside = gridAfterOpenUnderPage({
      grid: EMPTY_DRAWER_GRID,
      entry: TERMINAL,
      floats: floatsNever,
    });

    const grid = gridAfterOpenUnderPage({ grid: beside, entry: TERMINAL, floats: floatsAlways });

    expect(columnKinds({ grid })).toEqual([['terminal']]);
    expect(grid.bottom).toBeUndefined();
  });
});
