import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { parseStoredDockGrid, storedDockGridOf } from '../dockGridMemory/storedDockGrid';
import { layoutOf } from '../dockTabs/layoutOf';
import { gridAfterOpen } from '../gridAfterOpen';
import { gridWithout } from '../gridWithout';
import type { DrawerGrid, OpenDrawer } from '../state';
import { gridWithStageTool } from './gridWithStageTool';
import { gridWithoutStageTool } from './gridWithoutStageTool';
import { stagePanelsOf } from './stagePanelsOf';

const BROWSER: OpenDrawer = { kind: 'browser', sessionId: null, payload: null };
const MONITORING: OpenDrawer = { kind: 'monitoring', sessionId: null, payload: null };
const TERMINAL: OpenDrawer = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'tab-harborline-dev' }) },
};

const GRID: DrawerGrid = {
  columns: [[BROWSER], [MONITORING], [TERMINAL]],
  used: ['browser', 'monitoring', 'terminal'],
  focus: { at: 'page' },
  widths: {},
  splits: {},
};

const staged = ({ grid }: { readonly grid: DrawerGrid | null }): DrawerGrid => {
  if (grid === null) {
    throw new Error('the tool should have a place on the stage');
  }
  return grid;
};

describe('a tool placed on the stage in the dock grid', () => {
  it('leaves the dock columns and keeps its panel in the open tools', () => {
    const grid = staged({ grid: gridWithStageTool({ grid: GRID, key: 'browser' }) });
    expect(grid.stage?.keys).toEqual(['browser']);
    expect(grid.columns.flat().map((panel) => panel.kind)).toContain('browser');
    expect(
      layoutOf({ columns: grid.columns, tabs: grid.tabs, stage: grid.stage?.keys }).columns.flat(),
    ).toHaveLength(2);
    expect(grid.focus).toEqual({ at: 'tool', kind: 'browser' });
  });

  it('leaves the foot when it goes to the stage', () => {
    const footed: DrawerGrid = { ...GRID, bottom: { keys: ['terminal'], height: 300 } };
    const grid = staged({ grid: gridWithStageTool({ grid: footed, key: 'terminal' }) });
    expect(grid.bottom).toEqual({ keys: [], height: 300 });
    expect(grid.stage?.keys).toEqual(['terminal']);
  });

  it('refuses a tool that is not open, a third guest and a tool folded into tabs', () => {
    expect(gridWithStageTool({ grid: GRID, key: 'ask' })).toBeNull();
    const two = staged({ grid: gridWithStageTool({ grid: GRID, key: 'browser' }) });
    const both = staged({ grid: gridWithStageTool({ grid: two, key: 'terminal' }) });
    expect(gridWithStageTool({ grid: both, key: 'monitoring' })).toBeNull();
    const tabbed: DrawerGrid = {
      ...GRID,
      tabs: { browser: { keys: ['browser', 'monitoring'], active: 'browser' } },
    };
    expect(gridWithStageTool({ grid: tabbed, key: 'monitoring' })).toBeNull();
  });

  it('takes a second Terminal panel as a guest and refuses one that does not exist', () => {
    const split: DrawerGrid = {
      ...GRID,
      terminals: { 'terminal:2': { shells: [], side: 'right' } },
    };
    const grid = staged({ grid: gridWithStageTool({ grid: split, key: 'terminal:2' }) });
    expect(grid.stage?.keys).toEqual(['terminal:2']);
    expect(stagePanelsOf({ grid }).map((panel) => panel.kind)).toEqual(['terminal']);
    expect(gridWithStageTool({ grid: split, key: 'terminal:3' })).toBeNull();
    const kept = staged({ grid: gridWithoutStageTool({ grid, key: 'terminal:2' }) });
    expect(kept.stage).toBeUndefined();
  });

  it('goes back to the dock columns when it leaves the stage', () => {
    const on = staged({ grid: gridWithStageTool({ grid: GRID, key: 'browser' }) });
    const off = staged({ grid: gridWithoutStageTool({ grid: on, key: 'browser' }) });
    expect(off.stage).toBeUndefined();
    expect(
      layoutOf({ columns: off.columns, tabs: off.tabs, stage: off.stage?.keys }).columns.flat(),
    ).toHaveLength(3);
    expect(gridWithoutStageTool({ grid: off, key: 'browser' })).toBeNull();
  });

  it('survives opening another tool and closing the staged one', () => {
    const on = staged({ grid: gridWithStageTool({ grid: GRID, key: 'browser' }) });
    const opened = gridAfterOpen({
      grid: on,
      entry: { kind: 'ask', sessionId: null, payload: null },
    });
    expect(opened.stage?.keys).toEqual(['browser']);
    expect(opened.columns.flat().map((panel) => panel.kind)).toContain('browser');
    const closed = gridWithout({ grid: opened, kinds: ['browser'] });
    expect(closed.stage).toBeUndefined();
  });

  it('is saved with the grid and read back, and an older build ignores it', () => {
    const on = staged({ grid: gridWithStageTool({ grid: GRID, key: 'browser' }) });
    const raw = storedDockGridOf({ grid: on });
    expect(parseStoredDockGrid({ raw })?.stage?.keys).toEqual(['browser']);

    expect(JSON.parse(raw).columns).toHaveLength(3);
  });

  it('drops a saved stage key that has no open tool, a repeat and more than two', () => {
    const raw = JSON.stringify({
      ...JSON.parse(storedDockGridOf({ grid: GRID })),
      stage: { keys: ['ask', 'browser', 'browser', 'terminal', 'monitoring'] },
    });
    expect(parseStoredDockGrid({ raw })?.stage?.keys).toEqual(['browser', 'terminal']);
  });
});
