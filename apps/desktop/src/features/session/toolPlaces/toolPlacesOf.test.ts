import { describe, expect, it } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { EMPTY_DRAWER_GRID } from '../../../store/slices/drawer/state';
import type { StageRoom } from '../../../store/slices/shellStage/types';
import { toolPlacesOf } from './toolPlacesOf';

const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });

const rowOf = (ids: ReadonlyArray<string>): PaneNode => ({
  kind: 'split',
  axis: 'row',
  weights: ids.map(() => 1 / ids.length),
  children: ids.map((id) => ({ kind: 'leaf', id })),
});

type SidesParams = {
  readonly tree: PaneNode | null;
  readonly room: StageRoom | null;
  readonly sessionId?: SessionId | null;
};

const sidesOf = ({ tree, room, sessionId = LEDGER }: SidesParams): ReadonlyArray<string> =>
  toolPlacesOf({
    state: {
      drawerGrid: EMPTY_DRAWER_GRID,
      currentSessionId: sessionId,
      currentWorkspaceId: null,
      openBoardWorkspaceId: null,
      shellStage: {},
      shellStageApart: null,
      appStudio: null,
    },
    tree,
    key: 'terminal',
    room,
  }).map(({ side }) => side);

describe('the places a tool can move to', () => {
  it('offers the four sides of one session with room', () => {
    expect(sidesOf({ tree: null, room: { width: 1200, height: 784 } })).toEqual([
      'left',
      'right',
      'top',
      'bottom',
    ]);
  });

  it('leaves out a side that has no room', () => {
    expect(sidesOf({ tree: null, room: { width: 600, height: 784 } })).toEqual([
      'right',
      'top',
      'bottom',
    ]);
  });

  it('leaves out the side of a row that is full, however wide the page is', () => {
    const tree = rowOf([LEDGER, 'session-notify-relay', 'session-payments-api']);

    expect(sidesOf({ tree, room: { width: 2400, height: 1200 } })).toEqual([
      'right',
      'top',
      'bottom',
    ]);
  });

  it('offers no side of the page when no session is open', () => {
    const tree = rowOf([LEDGER, 'session-notify-relay']);

    expect(sidesOf({ tree, room: { width: 2400, height: 1200 }, sessionId: null })).toEqual([
      'right',
      'bottom',
    ]);
  });
});
