import { describe, expect, it } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import { selectStageMinWidth } from './selectStageMinWidth';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });

const PAIR: PaneNode = {
  kind: 'split',
  axis: 'row',
  weights: [0.5, 0.5],
  children: [
    { kind: 'leaf', id: LEDGER },
    { kind: 'leaf', id: NOTIFY },
  ],
};

type StateParams = {
  readonly maximized?: SessionId | null;
  readonly tree?: PaneNode | null;
};

const stateOf = ({ maximized = null, tree = PAIR }: StateParams) => ({
  shellStageApart: null,
  shellStage: tree === null ? {} : { [HARBORLINE]: tree },
  currentWorkspaceId: HARBORLINE,
  currentSessionId: LEDGER,
  openBoardWorkspaceId: null,
  drawerGrid: EMPTY_DRAWER_GRID,
  appStudio: null,
  shellStageMaximized: { [HARBORLINE]: maximized },
});

describe('the width the shown stage needs', () => {
  it('is the sum of the cell minimums and the gap for two cells', () => {
    expect(selectStageMinWidth({ state: stateOf({}) })).toBe(808);
  });

  it('is zero with one session, with the focused cell maximized, or with no workspace', () => {
    expect(selectStageMinWidth({ state: stateOf({ tree: null }) })).toBe(0);
    expect(selectStageMinWidth({ state: stateOf({ maximized: LEDGER }) })).toBe(0);
    expect(selectStageMinWidth({ state: { ...stateOf({}), currentWorkspaceId: null } })).toBe(0);
  });
});
