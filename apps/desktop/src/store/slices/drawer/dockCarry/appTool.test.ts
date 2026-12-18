import { brandId, type SessionId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { sessionFixture } from '../../../../__tests__/helpers/actionFixtures';
import { BOARD_PLACE, sessionPlace } from '../../navigation/place';
import type { Place } from '../../navigation/types';
import { dockAfterPlace } from '../dockAfterPlace';
import { dockScopeOf } from '../dockScopeOf';
import { dockScopeInitialState, type DockScope } from '../dockScopeState';
import { keptTool } from '../keptTool';
import { EMPTY_DRAWER_GRID, type OpenDrawer } from '../state';

const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });

const ASSISTANT: OpenDrawer = { kind: 'assistant', sessionId: null, payload: null };
const ASK: OpenDrawer = { kind: 'ask', sessionId: LEDGER, payload: null };

const SESSIONS = [sessionFixture({ id: LEDGER }), sessionFixture({ id: NOTIFY })];

type MoveParams = {
  readonly from: Place;
  readonly to: Place;
  readonly drawer: OpenDrawer | null;
};

const move = ({ from, to, drawer }: MoveParams) =>
  dockAfterPlace({
    state: {
      ...dockScopeInitialState,
      dockScope: dockScopeOf({ place: from }),
      drawerGrid: EMPTY_DRAWER_GRID,
      sessions: SESSIONS,
    },
    place: to,
    drawer,
    back: null,
  });

const WALK: ReadonlyArray<Place> = [
  BOARD_PLACE,
  sessionPlace({ sessionId: LEDGER }),
  sessionPlace({ sessionId: NOTIFY }),
  BOARD_PLACE,
];

describe('the assistant is an app tool', () => {
  it('stays the open tool on every place and dock scope', () => {
    const scopes: ReadonlyArray<DockScope | undefined> = [undefined, null, LEDGER, NOTIFY];
    scopes.forEach((scope) => {
      WALK.forEach((place) => {
        expect(keptTool({ drawer: ASSISTANT, place, scope })).toEqual(ASSISTANT);
      });
    });
  });

  it('is still the open tool after the walk Board, session, session, Board', () => {
    const walked = WALK.slice(1).reduce<OpenDrawer | null>(
      (drawer, place, index) =>
        move({ from: WALK[index] ?? BOARD_PLACE, to: place, drawer }).drawer ?? null,
      ASSISTANT,
    );

    expect(walked).toEqual(ASSISTANT);
  });

  it('still drops a session tool when the scope changes', () => {
    const next = move({
      from: sessionPlace({ sessionId: LEDGER }),
      to: sessionPlace({ sessionId: NOTIFY }),
      drawer: ASK,
    });

    expect(next.drawer?.kind).not.toBe('ask');
  });
});
