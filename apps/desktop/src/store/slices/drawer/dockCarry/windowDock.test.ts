import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { sessionFixture, WORKSPACE } from '../../../../__tests__/helpers/actionFixtures';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { BOARD_PLACE, sessionPlace } from '../../navigation/place';
import { dockAfterPlace } from '../dockAfterPlace';
import { gridAfterOpen } from '../gridAfterOpen';
import { dockScopeInitialState, type DockScopeState } from '../dockScopeState';
import { EMPTY_DRAWER_GRID, type DrawerGrid, type OpenDrawer } from '../state';

const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });
const OTHER_WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });

const SESSIONS = [
  sessionFixture({ id: LEDGER }),
  sessionFixture({ id: NOTIFY }),
  sessionFixture({ id: PAYMENTS, workspaceId: OTHER_WORKSPACE }),
];

const TERMINAL_ID = brandId<TerminalTabId>({ value: `ws:${WORKSPACE}::t1` });

const PANELS: ReadonlyArray<OpenDrawer> = [
  { kind: 'browser', sessionId: LEDGER, payload: null },
  { kind: 'monitoring', sessionId: LEDGER, payload: null },
  { kind: 'ask', sessionId: LEDGER, payload: null },
  { kind: 'terminal', sessionId: null, payload: { terminalId: TERMINAL_ID } },
];

const LEDGER_GRID: DrawerGrid = PANELS.reduce(
  (grid, entry) => gridAfterOpen({ grid, entry }),
  EMPTY_DRAWER_GRID,
);

type StateParams = {
  readonly scope: DockScopeState['dockScope'];
  readonly grid: DrawerGrid;
};

const stateOf = ({ scope, grid }: StateParams) => ({
  ...dockScopeInitialState,
  dockScope: scope,
  drawerGrid: grid,
  sessions: SESSIONS,
});

const kindsOf = ({ grid }: { readonly grid: DrawerGrid | undefined }): ReadonlyArray<string> =>
  (grid?.columns ?? []).flat().map((panel) => panel.kind);

const enter = ({
  from,
  grid,
  to,
}: {
  readonly from: DockScopeState['dockScope'];
  readonly grid: DrawerGrid;
  readonly to: SessionId | null;
}) =>
  dockAfterPlace({
    state: stateOf({ scope: from, grid }),
    place: to === null ? BOARD_PLACE : sessionPlace({ sessionId: to }),
    drawer: null,
    back: null,
  });

describe('the tools belong to the window, not to the place', () => {
  it('keeps every open tool, and what each one shows, when another session opens', () => {
    const next = enter({ from: LEDGER, grid: LEDGER_GRID, to: NOTIFY }).drawerGrid;

    expect(next?.columns.flat()).toEqual(LEDGER_GRID.columns.flat());
  });

  it('keeps the tools bound to their session on Home', () => {
    const next = enter({ from: LEDGER, grid: LEDGER_GRID, to: null }).drawerGrid;

    expect(next?.columns.flat()).toEqual(LEDGER_GRID.columns.flat());
  });

  it('opens nothing and closes nothing on the way from Home into a session and back', () => {
    const home = gridAfterOpen({
      grid: EMPTY_DRAWER_GRID,
      entry: { kind: 'monitoring', sessionId: null, payload: null },
    });
    const inside = enter({ from: null, grid: home, to: NOTIFY }).drawerGrid ?? EMPTY_DRAWER_GRID;
    const out = enter({ from: NOTIFY, grid: inside, to: null }).drawerGrid;

    expect(kindsOf({ grid: inside })).toEqual(['monitoring']);
    expect(kindsOf({ grid: out })).toEqual(['monitoring']);
  });

  it('keeps the columns, the tab lists and the splits', () => {
    const merged: DrawerGrid = {
      ...LEDGER_GRID,
      tabs: { browser: { keys: ['browser', 'ask'], active: 'ask' } },
      splits: { 'browser/scripts': 0.4 },
    };

    const next = enter({ from: LEDGER, grid: merged, to: NOTIFY }).drawerGrid;

    expect(next?.columns.map((column) => column.map((panel) => panel.kind))).toEqual(
      merged.columns.map((column) => column.map((panel) => panel.kind)),
    );
    expect(next?.tabs).toEqual(merged.tabs);
    expect(next?.splits).toEqual(merged.splits);
  });

  it('opens nothing in a session when the window has no tool open', () => {
    const next = enter({ from: null, grid: EMPTY_DRAWER_GRID, to: NOTIFY });

    expect(kindsOf({ grid: next.drawerGrid })).toEqual([]);
  });

  it('keeps a terminal of another workspace and the shell it shows', () => {
    const next = enter({ from: LEDGER, grid: LEDGER_GRID, to: PAYMENTS }).drawerGrid;

    expect(next?.columns.flat().find((panel) => panel.kind === 'terminal')).toEqual({
      kind: 'terminal',
      sessionId: null,
      payload: { terminalId: TERMINAL_ID },
    });
  });

  it('keeps a session shell when the page moves to Home', () => {
    const sessionShell = brandId<TerminalTabId>({ value: `${LEDGER}::t1` });
    const grid = gridAfterOpen({
      grid: EMPTY_DRAWER_GRID,
      entry: { kind: 'terminal', sessionId: LEDGER, payload: { terminalId: sessionShell } },
    });

    const next = enter({ from: LEDGER, grid, to: null }).drawerGrid?.columns.flat()[0];

    expect(next).toEqual({
      kind: 'terminal',
      sessionId: LEDGER,
      payload: { terminalId: sessionShell },
    });
  });

  it('writes nothing while the same place stays', () => {
    const next = enter({ from: LEDGER, grid: LEDGER_GRID, to: LEDGER });

    expect(next.drawerGrid).toBeUndefined();
  });
});
