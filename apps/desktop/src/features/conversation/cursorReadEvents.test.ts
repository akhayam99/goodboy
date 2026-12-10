// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ParseContext } from '@goodboy/core/providers';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { parseProviderLine } from '../chat/parseProviderLine';
import { chatReadPaths } from './chatReadPath';
import { cursorReadEvents } from './cursorReadEvents';

const WORKING_DIR = '/code/harborline/payments-api';

const ctx: ParseContext = {
  runId: brandId<ProviderRunId>({ value: 'run-cursor-chat' }),
  now: () => brandId<IsoDateTime>({ value: '2026-12-10T10:00:00.000Z' }),
};

const line = (payload: unknown): string => JSON.stringify(payload);

const readStarted = (path: string) => ({
  type: 'tool_call',
  subtype: 'started',
  call_id: 'call-1',
  tool_call: { readToolCall: { args: { path } } },
});

const reads = (lines: ReadonlyArray<string>): ReadonlyArray<string> =>
  lines.flatMap((text) =>
    cursorReadEvents({ line: text, ctx }).flatMap((event) =>
      chatReadPaths({ event, workingDir: WORKING_DIR }),
    ),
  );

describe('cursorReadEvents', () => {
  it('counts the file a Cursor read tool opens, relative to the working folder', () => {
    expect(reads([line(readStarted(`${WORKING_DIR}/src/consent.ts`))])).toEqual(['src/consent.ts']);
  });

  it('keeps a path outside the working folder whole', () => {
    expect(reads([line(readStarted('/code/harborline/ledger-core/retry.ts'))])).toEqual([
      '/code/harborline/ledger-core/retry.ts',
    ]);
  });

  it('counts a read once, when it starts, never when it completes', () => {
    const completed = { ...readStarted(`${WORKING_DIR}/a.ts`), subtype: 'completed' };
    expect(reads([line(readStarted(`${WORKING_DIR}/a.ts`)), line(completed)])).toEqual(['a.ts']);
  });

  it.each([
    ['a shell call', { type: 'tool_call', subtype: 'started', tool_call: { shellToolCall: {} } }],
    ['a read with no path', readStarted('')],
    ['an assistant line', { type: 'assistant', message: { content: [] } }],
    ['a text that only mentions a read', { type: 'user', message: { content: 'readToolCall' } }],
  ])('ignores %s', (_label, payload) => {
    expect(reads([line(payload)])).toEqual([]);
  });

  it('ignores a line that is not json', () => {
    expect(reads(['{not json', '', 'plain text'])).toEqual([]);
  });
});

describe('a Cursor chat stream', () => {
  const assistant = (text: string, extra: Record<string, unknown> = {}) =>
    line({
      type: 'assistant',
      message: { role: 'assistant', content: [{ type: 'text', text }] },
      ...extra,
    });

  it('shows each sentence once when Cursor repeats the text it streamed before a tool call', () => {
    const lines = [
      assistant('Looking at ', { timestamp_ms: 1 }),
      assistant('the consent step.', { timestamp_ms: 2 }),
      assistant('Looking at the consent step.', { timestamp_ms: 3, model_call_id: 'call-0' }),
      assistant('It lives in ', { timestamp_ms: 4 }),
      assistant('src/consent.ts.', { timestamp_ms: 5 }),
      assistant('It lives in src/consent.ts.'),
    ];
    const text = lines
      .flatMap((text) => parseProviderLine({ provider: 'cursor', line: text, ctx }))
      .map((event) => (event.kind === 'assistant_text' ? event.delta : ''))
      .join('');
    expect(text.replace(/\s+/g, ' ').trim()).toBe(
      'Looking at the consent step. It lives in src/consent.ts.',
    );
  });
});
