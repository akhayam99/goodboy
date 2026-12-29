import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { earlierWorkOf } from './earlierWorkOf';

const AT = brandId<IsoDateTime>({ value: '2026-07-30T00:00:00.000Z' });
const FIRST = brandId<ProviderRunId>({ value: 'run-first' });
const SECOND = brandId<ProviderRunId>({ value: 'run-second' });
const CURRENT = brandId<ProviderRunId>({ value: 'run-current' });

const asked: TurnEvent = { kind: 'user_text', runId: FIRST, text: 'fix the retry', at: AT };

const started = ({ runId }: { readonly runId: ProviderRunId }): TurnEvent => ({
  kind: 'tool_call_start',
  runId,
  toolUseId: 'call-1',
  toolName: 'Bash',
  input: { command: 'pnpm test' },
  at: AT,
});

const ended = ({ runId }: { readonly runId: ProviderRunId }): TurnEvent => ({
  kind: 'tool_call_end',
  runId,
  toolUseId: 'call-1',
  output: null,
  isError: true,
  at: AT,
});

const edited = ({ runId }: { readonly runId: ProviderRunId }): TurnEvent => ({
  kind: 'file_edit',
  runId,
  path: '/tmp/ledger-core/src/retry.ts',
  editType: 'modify',
  at: AT,
});

const workOf = ({ events }: { readonly events: ReadonlyArray<TurnEvent> }) =>
  earlierWorkOf({ events, runId: CURRENT, workingDir: '/tmp/ledger-core' });

describe('earlierWorkOf', () => {
  it('answers nothing when only notes, errors or a session start were recorded', () => {
    expect(
      workOf({
        events: [
          asked,
          { kind: 'provider_session_init', runId: FIRST, providerSessionId: 'x', at: AT },
          { kind: 'error', runId: FIRST, message: 'usage limit', at: AT },
          { kind: 'decision_note', runId: FIRST, message: 'retrying on codex', at: AT },
        ],
      }),
    ).toBeNull();
  });

  it('keeps calls with the same id in two attempts apart', () => {
    expect(
      workOf({
        events: [
          asked,
          started({ runId: FIRST }),
          started({ runId: SECOND }),
          ended({ runId: SECOND }),
        ],
      }),
    ).toMatchObject({
      attempts: 2,
      toolCalls: [{ outcome: 'unrecorded' }, { outcome: 'failed' }],
    });
  });

  it('keeps the text of two attempts apart', () => {
    expect(
      workOf({
        events: [
          asked,
          { kind: 'assistant_text', runId: FIRST, delta: 'I ran ', at: AT },
          { kind: 'assistant_text', runId: FIRST, delta: 'the tests.', at: AT },
          { kind: 'assistant_text', runId: SECOND, delta: 'Now the fix.', at: AT },
        ],
      })?.text,
    ).toBe('I ran the tests.\n\nNow the fix.');
  });

  it('names a file once, from the folder of the turn, and skips the current run', () => {
    expect(
      workOf({ events: [asked, edited({ runId: FIRST }), edited({ runId: SECOND })] })?.files,
    ).toEqual(['src/retry.ts']);
    expect(workOf({ events: [asked, edited({ runId: CURRENT })] })).toBeNull();
  });

  it('names a windows file from the folder of the turn, once for two spellings', () => {
    const events: ReadonlyArray<TurnEvent> = [
      'C:\\work\\ledger-core\\src\\retry.ts',
      'c:/work/ledger-core/src/retry.ts',
    ].map((path) => ({ kind: 'file_edit', runId: FIRST, path, editType: 'modify', at: AT }));
    expect(
      earlierWorkOf({ events, runId: CURRENT, workingDir: 'C:\\work\\ledger-core' })?.files,
    ).toEqual(['src/retry.ts']);
  });
});
