import { describe, expect, it } from 'vitest';
import type { TeamChatTurn } from '../work/teamChatTypes';
import { settledAnswersOf } from './settledAnswersOf';
import { teamAnswerMarkOf } from './teamAnswerMarkOf';

type Turn = Pick<TeamChatTurn, 'id' | 'status' | 'check' | 'look'>;

type CheckStatus = NonNullable<TeamChatTurn['check']>['status'];

const checkOf = (status: CheckStatus): TeamChatTurn['check'] => ({
  account: 'They say a refund is off.',
  status,
  runId: null,
  found: null,
  readBy: null,
  error: null,
});
const turn = (id: string, status: Turn['status'], check: Turn['check'] = null): Turn => ({
  id,
  status,
  check,
  look: null,
});

const LOOK = {
  startedAt: 0,
  tookMs: 0,
  runId: null,
  hold: 'not-asked',
  account: null,
  finding: null,
  readTask: null,
  task: null,
  sessionId: null,
} as const;
const looked: Turn = { ...turn('1', 'done'), look: { ...LOOK, stage: 'done' } };
const offered: Turn = { ...turn('1', 'done'), look: { ...LOOK, stage: 'offered' } };

describe('teamAnswerMarkOf', () => {
  it('has no mark before a question', () => {
    expect(teamAnswerMarkOf({ turns: [], seen: [] })).toBeNull();
  });

  it('runs while a question or a look in the code runs', () => {
    expect(teamAnswerMarkOf({ turns: [turn('1', 'running')], seen: [] })).toBe('running');
    const looking = [turn('1', 'done', checkOf('running'))];
    expect(teamAnswerMarkOf({ turns: looking, seen: ['1:done'] })).toBe('running');
  });

  it('goes once the answer was seen, and comes back for a newer one', () => {
    const first = [turn('1', 'done')];
    expect(teamAnswerMarkOf({ turns: first, seen: [] })).toBe('ready');
    const seen = settledAnswersOf({ turns: first });
    expect(teamAnswerMarkOf({ turns: first, seen })).toBeNull();
    expect(teamAnswerMarkOf({ turns: [...first, turn('2', 'failed')], seen })).toBe('failed');
  });

  it('waits when an analysis needs a press, until it was seen', () => {
    expect(teamAnswerMarkOf({ turns: [offered], seen: [] })).toBe('look-waiting');
    const seen = settledAnswersOf({ turns: [offered] });
    expect(teamAnswerMarkOf({ turns: [offered], seen })).toBeNull();
  });

  it('tells an analysis from a question', () => {
    const looks = (status: Turn['status']) => [{ ...looked, status }];
    expect(teamAnswerMarkOf({ turns: looks('running'), seen: [] })).toBe('look-running');
    expect(teamAnswerMarkOf({ turns: looks('done'), seen: [] })).toBe('look-ready');
    expect(teamAnswerMarkOf({ turns: looks('failed'), seen: [] })).toBe('look-failed');
    const then = [...looks('done'), turn('2', 'done')];
    expect(teamAnswerMarkOf({ turns: then, seen: [] })).toBe('ready');
  });

  it('comes back when the code was checked after the answer was seen', () => {
    const checked = [turn('1', 'done', checkOf('done'))];
    expect(teamAnswerMarkOf({ turns: checked, seen: ['1:done'] })).toBe('ready');
  });
});
