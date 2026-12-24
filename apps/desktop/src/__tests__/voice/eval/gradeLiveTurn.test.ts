import { describe, expect, it } from 'vitest';
import { gradeLiveTurn } from './gradeLiveTurn';
import type { LiveObserved, LiveTurn } from './liveConversationTypes';
import { readLiveConversations } from './readLiveConversations';

const IDS: Readonly<Record<string, string>> = { S1: 'session-1', S2: 'session-2' };

type GradeParams = {
  readonly turn: LiveTurn;
  readonly seen?: Partial<LiveObserved>;
};

const observedOf = ({ seen = {} }: Pick<GradeParams, 'seen'>): LiveObserved => ({
  runs: [],
  waiting: [],
  isQuestionOpen: false,
  picked: null,
  shown: '',
  answer: 'Done.',
  isNewTopic: false,
  rowIds: [],
  trace: '',
  ms: 1,
  ...seen,
});

const grade = ({ turn, seen }: GradeParams) =>
  gradeLiveTurn({
    turn,
    observed: observedOf({ seen }),
    idOfRef: ({ ref }) => IDS[ref] ?? null,
  });

const PIN: LiveTurn = {
  said: 'pin the webhook retry session',
  source: 'typed',
  ran: [{ cmd: 'session.pin', args: { session: 'S2' } }],
};

describe('the grade of one live turn', () => {
  it('passes the command that ran on its object', () => {
    const result = grade({
      turn: PIN,
      seen: { runs: [{ id: 'session.pin', args: { session: 'session-2' } }] },
    });

    expect(result).toEqual({ problems: [], wrongActions: [] });
  });

  it('counts the right command on the wrong object as a wrong action', () => {
    const result = grade({
      turn: PIN,
      seen: { runs: [{ id: 'session.pin', args: { session: 'session-1' } }] },
    });

    expect(result.wrongActions).toEqual(['session.pin got session session-1, want S2']);
  });

  it('counts a command nobody asked for as a wrong action, and a missing one as a problem', () => {
    const result = grade({ turn: PIN, seen: { runs: [{ id: 'session.archive', args: {} }] } });

    expect(result.wrongActions).toEqual(['session.archive ran and was not asked']);
    expect(result.problems).toContain('session.pin did not run');
  });

  it('lets an answer command run on a turn that asks for no action', () => {
    const result = grade({
      turn: { said: 'what is running', source: 'voice', saysAny: ['running'] },
      seen: { runs: [{ id: 'ask.running', args: {} }], answer: '2 agents running' },
    });

    expect(result.problems).toEqual([]);
  });

  it('takes the row of the list just shown for an ordinal', () => {
    const turn: LiveTurn = {
      said: 'stop the second one',
      source: 'voice',
      ran: [{ cmd: 'lead.stop|agent.stop', args: { session: 'row:2' } }],
    };

    const right = grade({
      turn,
      seen: {
        rowIds: ['session-1', 'session-2'],
        runs: [{ id: 'lead.stop', args: { session: 'session-2' } }],
      },
    });
    const wrong = grade({
      turn,
      seen: {
        rowIds: ['session-1', 'session-2'],
        runs: [{ id: 'lead.stop', args: { session: 'session-1' } }],
      },
    });

    expect(right.problems).toEqual([]);
    expect(wrong.wrongActions).toHaveLength(1);
  });

  it('says when a question is open and none was wanted, and the other way round', () => {
    expect(grade({ turn: PIN, seen: { isQuestionOpen: true } }).problems).toContain(
      'a question is open',
    );
    expect(
      grade({ turn: { said: 'pin one', source: 'voice', isQuestion: true } }).problems,
    ).toEqual(['no question is open']);
  });

  it('wants the bubble near the meant sentence, the pick and a word of the answer', () => {
    const turn: LiveTurn = {
      said: 'pinned the webhook retry session',
      source: 'voice',
      heard: 'pin the webhook retry session',
      picks: 1,
      saysAny: ['ledger-core'],
    };

    const result = grade({
      turn,
      seen: { shown: 'pinned the webhook retry session', picked: 0 },
    });

    expect(result.problems).toEqual([
      'picked 0, want 1',
      'heard "pinned the webhook retry session", meant "pin the webhook retry session"',
      'answered "Done.", want one of ledger-core',
    ]);
    expect(
      grade({ turn, seen: { shown: 'Pin the webhook retry session.', picked: 1 } }).problems,
    ).toEqual(['answered "Done.", want one of ledger-core']);
  });

  it('fails a step that still waits for a yes', () => {
    expect(grade({ turn: PIN, seen: { waiting: ['session.archive'] } }).problems).toContain(
      'waits for a yes on session.archive',
    );
  });
});

describe('the live conversations', () => {
  it('are at least 25, half in Italian, with the flows a real day has', () => {
    const live = readLiveConversations();
    const turns = live.flatMap((conversation) => conversation.turns);
    const italian = live.filter((conversation) => conversation.lang === 'it').length;

    expect(live.length).toBeGreaterThanOrEqual(25);
    expect(italian * 2).toBeGreaterThanOrEqual(live.length);
    expect(new Set(live.map((conversation) => conversation.id)).size).toBe(live.length);
    expect(turns.some((turn) => turn.isQuestion === true)).toBe(true);
    expect(turns.some((turn) => turn.picks !== undefined)).toBe(true);
    expect(turns.some((turn) => turn.heard !== undefined)).toBe(true);
    expect(turns.some((turn) => turn.isAfterRestart === true)).toBe(true);
    expect(turns.some((turn) => turn.isNewTopic === true)).toBe(true);
    expect(turns.some((turn) => turn.said.startsWith('no, '))).toBe(true);
    expect(
      turns.some((turn) => (turn.ran ?? []).some((step) => step.cmd.includes('terminal.press'))),
    ).toBe(true);
    expect(turns.some((turn) => turn.ran === undefined && turn.saysAny === undefined)).toBe(true);
  });
});
