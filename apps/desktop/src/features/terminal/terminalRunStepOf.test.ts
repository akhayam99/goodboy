import { describe, expect, it } from 'vitest';
import { sessionOf } from '../workspace/testing/sessionColumn';
import type { TerminalRun } from '../../store/slices/terminal/state';
import { terminalRunNoteOf } from './terminalRunNoteOf';
import { terminalRunStepOf } from './terminalRunStepOf';

const NOW = 1_000_000;

const runOf = (phase: TerminalRun['phase'] = 'waiting'): TerminalRun => ({
  scriptName: 'dev',
  projectName: 'payments-api',
  sessionId: sessionOf({ goal: 'Retry the webhook' }).id,
  startedAt: NOW - 5_000,
  phase,
  url: null,
  exitCode: null,
  tail: [],
});

const listener = { port: 5173, address: '127.0.0.1', protocol: 'tcp' as const, pid: 4100 };

describe('what a run does next', () => {
  it('opens the first listener, and waits while there is none', () => {
    expect(
      terminalRunStepOf({ run: runOf(), listeners: [listener], exit: undefined, now: NOW }),
    ).toEqual({
      kind: 'open',
      listener,
    });
    expect(terminalRunStepOf({ run: runOf(), listeners: [], exit: undefined, now: NOW })).toEqual({
      kind: 'wait',
    });
  });

  it('goes quiet after 30 seconds without a port', () => {
    expect(
      terminalRunStepOf({ run: runOf(), listeners: [], exit: undefined, now: NOW + 25_000 }),
    ).toEqual({ kind: 'quiet' });
  });

  it('fails on an error exit and finishes quietly on a clean one', () => {
    expect(
      terminalRunStepOf({
        run: runOf(),
        listeners: [],
        exit: { code: 2, command: 'vite' },
        now: NOW,
      }),
    ).toEqual({ kind: 'failed', code: 2 });
    expect(
      terminalRunStepOf({
        run: runOf(),
        listeners: [],
        exit: { code: 0, command: 'tsc' },
        now: NOW,
      }),
    ).toEqual({ kind: 'done' });
  });

  it('never decides twice for a run that already settled', () => {
    expect(
      terminalRunStepOf({ run: runOf('opened'), listeners: [listener], exit: undefined, now: NOW }),
    ).toEqual({ kind: 'wait' });
  });

  it('words the note for the tab', () => {
    expect(terminalRunNoteOf({ run: runOf('quiet') })?.text).toBe(
      'dev opened no port in 30 seconds',
    );
    expect(terminalRunNoteOf({ run: { ...runOf('failed'), exitCode: 2, tail: ['boom'] } })).toEqual(
      {
        text: 'dev exited with code 2',
        lines: ['boom'],
      },
    );
    expect(terminalRunNoteOf({ run: runOf('opened') })).toBeNull();
  });
});
