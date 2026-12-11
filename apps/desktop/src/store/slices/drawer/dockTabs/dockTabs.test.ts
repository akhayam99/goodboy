import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { gridAfterOpen } from '../gridAfterOpen';
import { shellPanelsOf } from '../shellPanelsOf';
import { gridWithout } from '../gridWithout';
import { EMPTY_DRAWER_GRID, type DrawerGrid, type OpenDrawer } from '../state';
import { gridWithLayout } from './gridWithLayout';
import { layoutOf } from './layoutOf';
import { tabGroupsOf } from './tabGroupsOf';

const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });

const TERMINAL: OpenDrawer = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'tab-harborline' }) },
};
const BROWSER: OpenDrawer = { kind: 'browser', sessionId: null, payload: null };
const MONITOR: OpenDrawer = { kind: 'monitoring', sessionId: null, payload: null };
const SCRIPTS: OpenDrawer = {
  kind: 'pull-request',
  sessionId: SESSION,
  payload: { mountId: brandId<MountId>({ value: 'mount-1' }) },
};
const ASK: OpenDrawer = { kind: 'ask', sessionId: SESSION, payload: null };

const MERGED: DrawerGrid = {
  ...EMPTY_DRAWER_GRID,
  columns: [[TERMINAL, SCRIPTS, ASK], [BROWSER]],
  used: ['browser', 'terminal', 'pull-request', 'ask'],
  tabs: { terminal: { keys: ['terminal', 'pull-request', 'ask'], active: 'pull-request' } },
};

const kindsOf = ({ grid }: { readonly grid: DrawerGrid }) =>
  grid.columns.map((column) => column.map((panel) => panel.kind));

describe('the tab lists of the dock grid', () => {
  it('hides the members of a cell from the layout and keeps them open', () => {
    const layout = layoutOf({ columns: MERGED.columns, tabs: MERGED.tabs });

    expect(layout.columns.map((column) => column.map((panel) => panel.kind))).toEqual([
      ['terminal'],
      ['browser'],
    ]);
    expect(layout.hidden.map((panel) => panel.kind)).toEqual(['pull-request', 'ask']);
    expect(tabGroupsOf({ tabs: MERGED.tabs })).toEqual({
      terminal: ['terminal', 'pull-request', 'ask'],
    });
  });

  it('writes a moved layout back with each member behind its lead', () => {
    const next = gridWithLayout({
      grid: MERGED,
      layout: {
        columns: [['browser'], ['terminal']],
        groups: { terminal: ['terminal', 'pull-request', 'ask'] },
      },
      active: null,
    });

    expect(kindsOf({ grid: next })).toEqual([['browser'], ['terminal', 'pull-request', 'ask']]);
    expect(next.tabs?.terminal?.active).toBe('pull-request');
  });

  it('keeps no tab list for a cell with one tab', () => {
    const next = gridWithLayout({
      grid: MERGED,
      layout: { columns: [['terminal'], ['browser']], groups: { terminal: ['terminal'] } },
      active: null,
    });

    expect(next.tabs).toBeUndefined();
  });

  it('closes a member and keeps the rest of the cell', () => {
    const next = gridWithout({ grid: MERGED, kinds: ['ask'] });

    expect(next.tabs).toEqual({
      terminal: { keys: ['terminal', 'pull-request'], active: 'pull-request' },
    });
  });

  it('hands the cell to the next tab when the lead closes, and drops a list of one', () => {
    const handed = gridWithout({ grid: MERGED, kinds: ['terminal'] });
    const plain = gridWithout({ grid: handed, kinds: ['ask'] });

    expect(handed.tabs).toEqual({
      'pull-request': { keys: ['pull-request', 'ask'], active: 'pull-request' },
    });
    expect(layoutOf({ columns: handed.columns, tabs: handed.tabs }).columns.flat()[0]?.kind).toBe(
      'pull-request',
    );
    expect(plain.tabs).toBeUndefined();
  });

  it('opens a new tool beside the cells, counting a cell with tabs once', () => {
    const next = gridAfterOpen({ grid: MERGED, entry: MONITOR });

    expect(kindsOf({ grid: next })).toEqual([
      ['terminal', 'pull-request', 'ask'],
      ['browser'],
      ['monitoring'],
    ]);
    expect(next.tabs).toEqual(MERGED.tabs);
  });
});
