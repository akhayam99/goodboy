import { describe, expect, it } from 'vitest';
import type { VoiceTurnItem } from '@goodboy/types';
import type { PendingStep, Plan } from '../commands/plan';
import type {
  VoiceHeard,
  VoiceHistoryStepEntry,
  VoiceSpoken,
} from '../../store/slices/voice/state';
import { cardKeyOf } from './cardKeyOf';
import { cardViewOf, type CardView } from './cardViewOf';
import { turnEntryOf } from './turnEntryOf';

const heardOf = (patch: Partial<VoiceHeard>): VoiceHeard => ({
  id: 'turn-one',
  captureId: null,
  said: 'merge the payments-api branch',
  pendingWords: '',
  source: 'voice',
  language: 'en',
  verdict: 'idle',
  error: null,
  ...patch,
});

const STEP: VoiceHistoryStepEntry = {
  index: 0,
  commandId: 'board.filter',
  text: 'Filter board by payments-api',
  status: 'done',
  reason: null,
  touched: [],
  inverse: null,
  undoId: 'undo-0',
};

const spokenOf = (patch: Partial<VoiceSpoken>): VoiceSpoken => ({
  id: 'phrase-one',
  said: 'merge the',
  pendingWords: 'payments',
  language: 'en',
  workspaceId: null,
  isFinal: false,
  startedAtMs: 0,
  workingHeardId: null,
  ...patch,
});

type TurnParams = {
  readonly status: 'running' | 'done' | 'failed' | 'cancelled' | 'stopped';
  readonly items?: ReadonlyArray<VoiceTurnItem>;
  readonly steps?: ReadonlyArray<VoiceHistoryStepEntry>;
  readonly outcome?: string;
};

const turnOf = ({ status, items = [], steps = [], outcome = '' }: TurnParams) =>
  turnEntryOf({
    id: 'turn-one',
    said: 'merge the payments-api branch',
    source: 'voice',
    outcome,
    status,
    steps,
    items,
    createdAt: '2026-12-24T10:00:00.000Z',
  });

const planOf = (pending: PendingStep): Plan => ({
  id: 'turn-one',
  utterance: 'merge the payments-api branch',
  language: 'en',
  source: 'voice',
  status: 'needs',
  screen: { sessionId: null },
  steps: [
    {
      index: 0,
      commandId: 'git.merge',
      raw: {},
      status: 'needs',
      describe: null,
      resolved: null,
      picked: {},
      pending,
      isConfirmed: false,
      outcome: null,
      reason: null,
      undoId: null,
      inverse: null,
      seen: null,
    },
  ],
});

type Patch = Partial<Parameters<typeof cardViewOf>[0]>;

const viewOf = (patch: Patch): CardView =>
  cardViewOf({
    mic: 'ready',
    isListeningOn: false,
    heard: null,
    plan: null,
    heardTurn: null,
    choiceTurn: null,
    spoken: null,
    dismissedKey: null,
    note: null,
    noticeDismissedKey: null,
    ...patch,
  });

describe('the card view', () => {
  it('is none with nothing going on', () => {
    expect(viewOf({})).toEqual({ kind: 'none' });
  });

  it('listens with nothing said', () => {
    expect(
      viewOf({
        isListeningOn: true,
        mic: 'listening',
        heard: heardOf({ verdict: 'listening', said: '' }),
      }),
    ).toEqual({ kind: 'listening' });
    expect(viewOf({ isListeningOn: true })).toEqual({ kind: 'listening' });
  });

  it('shows the live words with the unsure ones apart', () => {
    expect(
      viewOf({
        isListeningOn: true,
        mic: 'listening',
        heard: heardOf({ verdict: 'listening', said: 'merge the', pendingWords: 'payments' }),
      }),
    ).toEqual({ kind: 'live', said: 'merge the', pendingWords: 'payments' });
  });

  it('shows the words of an open microphone as they come, over an older result', () => {
    const live = { kind: 'live', said: 'merge the', pendingWords: 'payments' };

    expect(viewOf({ isListeningOn: true, spoken: spokenOf({}) })).toEqual(live);
    expect(
      viewOf({
        isListeningOn: true,
        spoken: spokenOf({}),
        heard: heardOf({ verdict: 'unheard' }),
      }),
    ).toEqual(live);
  });

  it('stays small while a phrase of an open microphone has no words', () => {
    const spoken = spokenOf({ said: '', pendingWords: '' });

    expect(viewOf({ isListeningOn: true, spoken })).toEqual({ kind: 'listening' });
  });

  it('keeps the work and the question in front of a new phrase', () => {
    const plan = planOf({ kind: 'confirm', text: 'Merge payments-api into main?', verb: 'Merge' });

    expect(
      viewOf({
        isListeningOn: true,
        spoken: spokenOf({}),
        heard: heardOf({ verdict: 'working' }),
      }).kind,
    ).toBe('working');
    expect(viewOf({ isListeningOn: true, spoken: spokenOf({}), plan }).kind).toBe('confirm');
  });

  it('works once the phrase is sent', () => {
    expect(viewOf({ heard: heardOf({ verdict: 'working' }) })).toEqual({
      kind: 'working',
      said: 'merge the payments-api branch',
    });
  });

  it('asks a question with at most three numbered choices', () => {
    const plan = planOf({
      kind: 'clarify',
      question: 'Which branch?',
      argName: 'branch',
      candidates: ['a', 'b', 'c', 'd'].map((label) => ({ label, detail: null, value: label })),
    });
    expect(viewOf({ plan })).toEqual({
      kind: 'question',
      source: 'plan',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Which branch?',
      options: ['a', 'b', 'c'],
    });
  });

  it('asks the open question of the model the same way', () => {
    const choiceTurn = turnOf({
      status: 'running',
      items: [{ kind: 'choice', question: 'Which one?', options: ['One', 'Two'], picked: null }],
    });
    expect(viewOf({ choiceTurn })).toEqual({
      kind: 'question',
      source: 'turn',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Which one?',
      options: ['One', 'Two'],
    });
  });

  it('asks to confirm with one verb', () => {
    const plan = planOf({ kind: 'confirm', text: 'Merge payments-api into main?', verb: 'Merge' });
    expect(viewOf({ plan })).toEqual({
      kind: 'confirm',
      id: 'turn-one',
      stepIndex: 0,
      sentence: 'Merge payments-api into main?',
      verb: 'Merge',
    });
  });

  it('says what it did with an undo', () => {
    expect(
      viewOf({
        heard: heardOf({ verdict: 'planned' }),
        heardTurn: turnOf({
          status: 'done',
          items: [{ kind: 'action', stepIndex: 0 }],
          steps: [STEP],
        }),
      }),
    ).toEqual({
      kind: 'done',
      id: 'turn-one',
      line: 'Filtered board by payments-api',
      canUndo: true,
    });
  });

  it('says one line for several steps', () => {
    const view = viewOf({
      heard: heardOf({ verdict: 'planned' }),
      heardTurn: turnOf({
        status: 'done',
        items: [
          { kind: 'action', stepIndex: 0 },
          { kind: 'action', stepIndex: 1 },
          { kind: 'end', text: 'Done, 2 steps.' },
        ],
        steps: [STEP, { ...STEP, index: 1, text: 'Open Calendar', undoId: 'undo-1' }],
      }),
    });
    expect(view).toMatchObject({
      kind: 'done',
      line: 'Filtered board by payments-api and opened Calendar',
      canUndo: true,
    });
  });

  it('offers no undo when one of the steps would stay', () => {
    const merged = {
      ...STEP,
      text: 'Merge payments-api#318',
      undoId: null,
      touched: [{ kind: 'pullRequest', id: 'payments-api#318' }],
    };
    const view = viewOf({
      heard: heardOf({ verdict: 'planned' }),
      heardTurn: turnOf({ status: 'done', steps: [merged, { ...STEP, index: 1 }] }),
    });
    expect(view).toMatchObject({
      kind: 'done',
      line: 'Merged payments-api#318 and filtered board by payments-api',
      canUndo: false,
    });
  });

  it('offers no undo when a step does not say what it touched', () => {
    const deleted = {
      ...STEP,
      text: 'Delete all notifications',
      undoId: null,
      inverse: null,
      touched: [],
    };
    const view = viewOf({
      heard: heardOf({ verdict: 'planned' }),
      heardTurn: turnOf({
        status: 'done',
        steps: [deleted, { ...STEP, index: 1, undoId: 'undo-1' }],
      }),
    });
    expect(view).toMatchObject({ kind: 'done', canUndo: false });
  });

  it('says what it does now, and shows the steps of a phrase with several', () => {
    const plan = planOf({ kind: 'confirm', text: 'Merge payments-api#318', verb: 'Merge' });
    const [asking] = plan.steps;
    if (asking === undefined) {
      throw new Error('no step');
    }
    const merging = {
      ...asking,
      status: 'running',
      pending: null,
      describe: 'Merge payments-api#318',
    } as const;
    const heard = heardOf({ verdict: 'planned' });
    const heardTurn = turnOf({ status: 'running' });
    expect(
      viewOf({ heard, heardTurn, plan: { ...plan, status: 'running', steps: [merging] } }),
    ).toEqual({
      kind: 'working',
      said: 'merge the payments-api branch',
      doing: 'Merging payments-api#318',
    });
    const next = { ...merging, index: 1, status: 'waiting', describe: 'Open Calendar' } as const;
    expect(
      viewOf({ heard, heardTurn, plan: { ...plan, status: 'running', steps: [merging, next] } }),
    ).toMatchObject({
      steps: {
        rows: [
          { index: 0, status: 'running', text: 'Merge payments-api#318' },
          { index: 1, status: 'waiting', text: 'Open Calendar' },
        ],
        more: 0,
      },
    });
  });

  it('answers with the sentence', () => {
    expect(
      viewOf({
        heard: heardOf({ verdict: 'planned' }),
        heardTurn: turnOf({
          status: 'done',
          items: [{ kind: 'answer', markdown: 'Two need you.', refs: [], asOf: null }],
        }),
      }),
    ).toEqual({ kind: 'answer', id: 'turn-one', markdown: 'Two need you.' });
  });

  it('fails with the reason and a retry of the turn', () => {
    expect(
      viewOf({
        heard: heardOf({ verdict: 'failed', error: 'No model answered in time.' }),
        heardTurn: turnOf({ status: 'failed', outcome: 'Stopped' }),
      }),
    ).toEqual({
      kind: 'failed',
      id: 'turn-one',
      reason: 'No model answered in time.',
      retry: 'turn',
    });
  });

  it('fails an unloaded phrase with a retry of the phrase', () => {
    expect(viewOf({ heard: heardOf({ verdict: 'unloaded' }) })).toMatchObject({
      kind: 'failed',
      retry: 'phrase',
    });
  });

  it('fails without a retry when no turn holds the phrase', () => {
    expect(viewOf({ heard: heardOf({ verdict: 'failed', error: 'No mic.' }) })).toEqual({
      kind: 'failed',
      id: 'turn-one',
      reason: 'No mic.',
      retry: null,
    });
  });

  it('says it heard nothing', () => {
    expect(viewOf({ heard: heardOf({ verdict: 'unheard' }) })).toEqual({
      kind: 'unheard',
      id: 'turn-one',
      line: 'I did not catch that. Say it again.',
    });
  });

  it('fails with the last line when the answer never came', () => {
    expect(
      viewOf({
        heard: heardOf({ verdict: 'planned' }),
        heardTurn: turnOf({
          status: 'failed',
          items: [{ kind: 'end', text: "That didn't work. Ask again in other words." }],
        }),
      }),
    ).toEqual({
      kind: 'failed',
      id: 'turn-one',
      reason: "That didn't work. Ask again in other words.",
      retry: 'turn',
    });
  });

  it('fails when only the steps before the stop worked', () => {
    expect(
      viewOf({
        heard: heardOf({ verdict: 'planned' }),
        heardTurn: turnOf({
          status: 'done',
          items: [{ kind: 'end', text: 'I stopped after 8 tool calls.', isStopped: true }],
        }),
      }),
    ).toMatchObject({ kind: 'failed', reason: 'I stopped after 8 tool calls.', retry: null });
  });

  it('shows nothing for a stopped turn', () => {
    expect(
      viewOf({
        heard: heardOf({ verdict: 'planned' }),
        heardTurn: turnOf({ status: 'cancelled' }),
      }),
    ).toEqual({ kind: 'none' });
  });

  it('drops a finished card that was dismissed and falls back to Listening', () => {
    const heard = heardOf({ verdict: 'unheard' });
    const key = cardKeyOf({ view: viewOf({ heard }) });

    expect(viewOf({ heard, dismissedKey: key })).toEqual({ kind: 'none' });
    expect(viewOf({ heard, dismissedKey: key, isListeningOn: true })).toEqual({
      kind: 'listening',
    });
  });

  it('keeps a card that was not the dismissed one', () => {
    const heard = heardOf({ verdict: 'unheard' });

    expect(viewOf({ heard, dismissedKey: 'unheard:other' })).toMatchObject({ kind: 'unheard' });
  });

  it('says the microphone is off for Goodboy with one action', () => {
    expect(viewOf({ mic: 'blocked' })).toEqual({
      kind: 'notice',
      id: 'blocked',
      line: 'macOS is blocking the microphone for Goodboy.',
      action: 'openSettings',
    });
  });

  it('says the speech model is still on its way', () => {
    expect(viewOf({ mic: 'downloading' })).toEqual({
      kind: 'notice',
      id: 'downloading',
      line: 'The speech model is downloading. Typing works now.',
      action: null,
    });
  });

  it('says a note over an older result and over the Listening pill', () => {
    const notice = { kind: 'notice', id: 'Stopped.', line: 'Stopped.', action: null };
    const note = { text: 'Stopped.', isFault: false };

    expect(viewOf({ note, heard: heardOf({ verdict: 'unheard' }) })).toEqual(notice);
    expect(viewOf({ note, isListeningOn: true })).toEqual(notice);
  });

  it('puts a note under the words of a hold, also before the first word', () => {
    const note = { text: 'Sent in 5 seconds.', isFault: false };
    const heard = heardOf({ verdict: 'listening', said: '' });

    expect(viewOf({ mic: 'listening', heard, note })).toEqual({
      kind: 'live',
      said: '',
      pendingWords: '',
      note: 'Sent in 5 seconds.',
    });
    expect(viewOf({ mic: 'listening', heard: { ...heard, said: 'merge' }, note })).toEqual({
      kind: 'live',
      said: 'merge',
      pendingWords: '',
      note: 'Sent in 5 seconds.',
    });
  });

  it('leaves a waiting step and running work in front of a notice', () => {
    const plan = planOf({ kind: 'confirm', text: 'Merge payments-api into main?', verb: 'Merge' });

    expect(viewOf({ mic: 'blocked', plan }).kind).toBe('confirm');
    expect(viewOf({ mic: 'blocked', heard: heardOf({ verdict: 'working' }) }).kind).toBe('working');
  });

  it('shows the older result again once the notice was closed', () => {
    const heard = heardOf({ verdict: 'unheard' });

    expect(viewOf({ mic: 'blocked', heard, noticeDismissedKey: 'notice:blocked' })).toMatchObject({
      kind: 'unheard',
    });
  });

  it('carries the reason of a step that comes from outside text', () => {
    const plan = planOf({
      kind: 'confirm',
      text: 'Merge payments-api into main?',
      verb: 'Merge',
      reason: 'outsideText',
    });

    expect(viewOf({ plan })).toMatchObject({ kind: 'confirm', reason: 'outsideText' });
  });
});
