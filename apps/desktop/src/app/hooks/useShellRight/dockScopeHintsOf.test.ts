import { brandId, type SessionId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { sessionFixture } from '../../../__tests__/helpers/actionFixtures';
import type { OpenDrawer } from '../../../store/slices/drawer/state';
import { dockScopeHintsOf } from './dockScopeHintsOf';

const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });

const SESSIONS = [
  sessionFixture({ id: LEDGER, goal: 'Reconcile the ledger' }),
  sessionFixture({ id: NOTIFY, goal: 'Retry failed notices' }),
];

const PANELS: ReadonlyArray<OpenDrawer> = [
  { kind: 'browser', sessionId: LEDGER, payload: null },
  { kind: 'ask', sessionId: NOTIFY, payload: null },
  { kind: 'monitoring', sessionId: null, payload: null },
];

describe('the hover of a dock tab', () => {
  it('names the session of every panel that is not the page', () => {
    expect(
      dockScopeHintsOf({ panels: PANELS, currentSessionId: NOTIFY, sessions: SESSIONS }),
    ).toEqual({
      browser: 'From Reconcile the ledger',
    });
  });

  it('names nothing when every panel belongs to the page or to no session', () => {
    expect(
      dockScopeHintsOf({ panels: PANELS.slice(1), currentSessionId: NOTIFY, sessions: SESSIONS }),
    ).toEqual({});
  });

  it('names nothing for a session that is gone', () => {
    expect(dockScopeHintsOf({ panels: PANELS, currentSessionId: null, sessions: [] })).toEqual({});
  });
});
