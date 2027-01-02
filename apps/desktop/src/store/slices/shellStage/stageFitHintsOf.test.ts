import { describe, expect, it } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { EMPTY_DRAWER_GRID, type OpenDrawer } from '../drawer/state';
import { stageFitHintsOf } from './stageFitHintsOf';

const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const TERMINAL: OpenDrawer = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 't1' }) },
};

type FitState = Parameters<typeof stageFitHintsOf>[0]['state'];

type StateParams = {
  readonly drawer: OpenDrawer | null;
  readonly columns: OpenDrawer[][];
};

const stateWith = ({ drawer, columns }: StateParams): FitState => ({
  drawer,
  drawerBack: null,
  drawerGrid: { ...EMPTY_DRAWER_GRID, columns },
  currentSessionId: LEDGER,
  currentWorkspaceId: null,
  openBoardWorkspaceId: null,
  shellStageApart: null,
  shellStage: {},
  appStudio: null,
  settings: {},
});

describe('stage fit hints', () => {
  it('sees a workspace terminal that has no session', () => {
    const state = stateWith({ drawer: TERMINAL, columns: [] });
    expect(stageFitHintsOf({ state }).isTerminalOpen).toBe(true);
  });

  it('does not ask to close the terminal that is moving', () => {
    const state = stateWith({ drawer: TERMINAL, columns: [] });
    expect(stageFitHintsOf({ state, movingKey: 'terminal' }).isTerminalOpen).toBe(false);
  });

  it('sees a terminal open in another dock column', () => {
    const state = stateWith({ drawer: null, columns: [[], [TERMINAL]] });
    expect(stageFitHintsOf({ state }).isTerminalOpen).toBe(true);
  });

  it('says no terminal when none is open', () => {
    const state = stateWith({ drawer: null, columns: [] });
    expect(stageFitHintsOf({ state }).isTerminalOpen).toBe(false);
  });
});
