// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandedId } from '../history/testing/brandedId';
import type { SessionId } from '@goodboy/types';
import { destinationEntryOf } from './destinationEntryOf';

const SESSION_ID = brandedId<SessionId>({ value: 'session-ledger-core' });

describe('the lens rows of the palette', () => {
  it('reads Open running agents, with the noun in lowercase', () => {
    const entry = destinationEntryOf({
      sessionId: SESSION_ID,
      destination: { pane: 'spawned', shortcut: 'session.spawned' },
    });

    expect(entry.label).toBe('Open running agents');
  });

  it('keeps the name of a place as written', () => {
    const entry = destinationEntryOf({
      sessionId: SESSION_ID,
      destination: { lens: 'context', shortcut: 'lens.context' },
    });

    expect(entry.label).toBe('Open Context');
  });

  it('says Link a task from for a list of an outside tool', () => {
    const entry = destinationEntryOf({
      sessionId: SESSION_ID,
      destination: { lens: 'linear', label: 'Linear' },
    });

    expect(entry.label).toBe('Link a task from Linear');
  });
});
