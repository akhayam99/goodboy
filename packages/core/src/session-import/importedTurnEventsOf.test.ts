import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { importedTurnEventsOf } from './importedTurnEventsOf';
import { importToolOfRunId } from './importToolOfRunId';
import { isImportedRunId } from './isImportedRunId';
import { SESSION_IMPORT_LIMITS } from './sessionImportLimits';
import type { ImportedConversation } from './types';

const isoOf = (value: string): IsoDateTime => brandId<IsoDateTime>({ value });
const IMPORTED_AT = isoOf('2026-12-25T09:00:00.000Z');
const ASKED_AT = isoOf('2026-06-01T09:00:00.000Z');

const CONVERSATION: ImportedConversation = {
  tool: 'codex',
  sourceSessionId: 'mock-1',
  title: 'Ledger credit',
  cwd: null,
  gitBranch: null,
  startedAt: ASKED_AT,
  endedAt: ASKED_AT,
  messages: [
    { role: 'user', text: 'Why twice?', at: ASKED_AT },
    { role: 'assistant', text: 'No key.', at: null },
    { role: 'assistant', text: 'I added one.', at: null },
    { role: 'user', text: 'Thanks', at: null },
  ],
  olderLeftOut: 0,
  unreadableLines: 0,
  hiddenSecrets: 0,
};

describe('importedTurnEventsOf', () => {
  it('starts a turn at each request and closes it', () => {
    const events = importedTurnEventsOf({ conversation: CONVERSATION, importedAt: IMPORTED_AT });

    expect(events.map((event) => `${event.kind} ${event.runId ?? ''}`)).toEqual([
      'decision_note import:codex:mock-1:0',
      'user_text import:codex:mock-1:1',
      'assistant_text import:codex:mock-1:1',
      'assistant_text import:codex:mock-1:1',
      'done import:codex:mock-1:1',
      'user_text import:codex:mock-1:2',
      'done import:codex:mock-1:2',
    ]);
    expect(events[3]).toMatchObject({ delta: '\n\nI added one.', at: ASKED_AT });
    expect(events.every((event) => isImportedRunId({ runId: event.runId }))).toBe(true);
    expect(importToolOfRunId({ runId: events[0]?.runId })).toBe('codex');
  });

  it('splits a long reply without losing a character or cutting a pair', () => {
    const text = `x${'🐕'.repeat(SESSION_IMPORT_LIMITS.eventChars)}`;
    const events = importedTurnEventsOf({
      conversation: { ...CONVERSATION, messages: [{ role: 'assistant', text, at: null }] },
      importedAt: IMPORTED_AT,
    });
    const deltas = events.flatMap((event) =>
      event.kind === 'assistant_text' ? [event.delta] : [],
    );

    expect(deltas.join('')).toBe(text);
    expect(deltas).toHaveLength(3);
    expect(deltas.every((delta) => new TextEncoder().encode(delta).byteLength < 65_536)).toBe(true);
    expect(deltas.every((delta) => !delta.startsWith('\udc15'))).toBe(true);
  });

  it('emits no usage, tool or permission event', () => {
    const kinds = importedTurnEventsOf({
      conversation: CONVERSATION,
      importedAt: IMPORTED_AT,
    }).map((event) => event.kind);

    expect([...new Set(kinds)].sort()).toEqual([
      'assistant_text',
      'decision_note',
      'done',
      'user_text',
    ]);
  });
});
