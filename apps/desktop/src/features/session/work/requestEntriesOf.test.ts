// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Agent } from '@goodboy/types';
import { withAssistantPart } from '../../../shared/utils/assistantPart/withAssistantPart';
import type { AutoReadMessage, AutoTreeView } from '../../../store/slices/auto-view/state';
import { aLeadPlan } from '../../auto/testing/autoViewFixtures';
import {
  AT,
  gAgent,
  gDelegation,
  gRefusal,
  gResult,
  gView,
  graphOf,
} from '../../auto/testing/runGraphFixtures';
import { requestEntriesOf, type RunMood } from './requestEntriesOf';
import { workTallyOf } from './workTallyOf';
import type { LeadSpeech, WorkEntry } from './workTypes';

const MINUTE = 60_000;

const URL_318 = 'https://github.com/harborline/payments-api/pull/318';

type SaidParams = {
  readonly said?: ReadonlyArray<readonly [number, string]>;
  readonly edits?: ReadonlyArray<number>;
  readonly reads?: ReadonlyArray<number>;
  readonly from?: number;
  readonly missing?: LeadSpeech['missing'];
};

const speechOf = ({
  said = [],
  edits = [],
  reads = [],
  from,
  missing = 'gone',
}: SaidParams): LeadSpeech => ({
  fromMs: from === undefined ? null : AT + from * MINUTE,
  missing,
  texts: said.map(([minute, text]) => ({
    startMs: AT + minute * MINUTE,
    endMs: AT + minute * MINUTE,
    text,
  })),
  readMs: reads.map((minute) => AT + minute * MINUTE),
  editMs: edits.map((minute) => AT + minute * MINUTE),
});

type EntriesParams = SaidParams & {
  readonly view: AutoTreeView;
  readonly agents?: ReadonlyArray<Agent>;
  readonly mood?: RunMood;
};

const entriesOf = ({
  view,
  agents = [],
  mood = 'over',
  ...speech
}: EntriesParams): ReadonlyArray<WorkEntry> =>
  requestEntriesOf({
    view,
    graph: graphOf({ view, agents }),
    speech: speechOf(speech),
    known: [{ url: URL_318, number: 318, label: '#318', state: 'open', mountId: null }],
    mood,
  });

type AskParams = {
  readonly minute: number;
  readonly text: string;
};

const ask = ({ minute, text }: AskParams): AutoReadMessage => ({
  rowId: `ask-${minute}`,
  createdAt: AT + minute * MINUTE,
  text,
  turn: minute,
});

type TallyParams = {
  readonly entries: ReadonlyArray<WorkEntry>;
};

const sentenceOf = ({ entries }: TallyParams): string =>
  workTallyOf({ entries })
    .map((part) => part.text)
    .join('')
    .trim();

type VerifiedParams = {
  readonly paths?: ReadonlyArray<string>;
  readonly added?: number;
  readonly removed?: number;
  readonly url?: string;
};

const resultOf = ({ paths = [], added = 0, removed = 0, url }: VerifiedParams): unknown => ({
  outcome: 'completed',
  declared: { summary: 'ok' },
  verified: {
    changedFiles: paths.map((path) => ({ path, ownership: 'attempt' })),
    changedTotals: { files: paths.length, added, removed },
    checks: [],
    ...(url !== undefined && { pullRequest: { url } }),
  },
});

const NOT_OK = {
  outcome: 'completed',
  declared: {
    summary: 'no',
    envelope: { verdict: 'not_ok', said: 'One credit is missing.', needs: '', notes: [] },
  },
  verified: { changedFiles: [], checks: [] },
};

const CHANGED = resultOf({ paths: ['postCredit.ts'], added: 12, removed: 3 });

describe('requestEntriesOf', () => {
  it('puts each agent and each answer under the request it belongs to', () => {
    const view = {
      ...gView({
        delegations: [
          gDelegation({ key: 'a', role: 'scout', at: AT + MINUTE, runId: 'run-1' }),
          gDelegation({ key: 'b', role: 'tester', at: AT + 11 * MINUTE, runId: 'run-2' }),
        ],
      }),
      requests: [ask({ minute: 10, text: 'And the same in notify-relay?' })],
    };
    const entries = entriesOf({
      view,
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })],
      said: [
        [2, 'The first credit is right.'],
        [5, 'The second credit comes from the retry.'],
        [12, 'It never writes a credit there.'],
      ],
    });

    expect(entries.map(({ answer }) => answer?.line)).toEqual([
      'The second credit comes from the retry.',
      'It never writes a credit there.',
    ]);
    expect(entries.map(({ rows }) => rows.map(({ row }) => row.agentId))).toEqual([
      ['agent-a'],
      ['agent-b'],
    ]);
    expect(entries[1]?.request).toBe('And the same in notify-relay?');
    expect(entries.map(({ state }) => state)).toEqual(['done', 'done']);
  });

  it('keeps the words of the person apart from what Fido added or wrote', () => {
    const view = {
      ...gView({}),
      rootAsk: withAssistantPart({
        words: 'Fix it',
        part: 'the retry in ledger-core',
        isWhole: false,
      }),
      requests: [
        ask({ minute: 10, text: withAssistantPart({ words: '', part: 'Test it', isWhole: true }) }),
      ],
    };
    const entries = entriesOf({ view });

    expect(entries).toMatchObject([
      { request: 'Fix it', addedText: 'the retry in ledger-core', isByAssistant: false },
      { request: 'Test it', addedText: null, isByAssistant: true },
    ]);
  });

  it('says of two requests read together that the first is answered below', () => {
    const view = {
      ...gView({}),
      requests: [
        ask({ minute: 10, text: 'Rename it' }),
        ask({ minute: 10.5, text: 'And test it' }),
      ],
    };
    const entries = entriesOf({
      view,
      reads: [0, 11],
      said: [
        [1, 'The first part is ready.'],
        [12, 'It is renamed and tested.'],
      ],
    });

    expect(entries.map(({ answerGap }) => answerGap)).toEqual([null, 'below', null]);
    expect(entries.map(({ answer }) => answer?.line ?? null)).toEqual([
      'The first part is ready.',
      null,
      'It is renamed and tested.',
    ]);
  });

  it('gives a request not read yet nothing of what the Lead still writes before it', () => {
    const view = { ...gView({}), requests: [ask({ minute: 10, text: 'Rename it' })] };
    const entries = entriesOf({
      view,
      mood: 'live',
      reads: [0, 15],
      said: [
        [12, 'The first part is ready.'],
        [16, 'It is renamed everywhere.'],
      ],
    });

    expect(entries.map(({ answer }) => answer?.line)).toEqual([
      'The first part is ready.',
      'It is renamed everywhere.',
    ]);
  });

  it.each(['reading', 'gone'] as const)(
    'does not say there was no answer while that part of the chat is %s',
    (missing) => {
      const view = {
        ...gView({}),
        requests: [ask({ minute: 10, text: 'Rename it' }), ask({ minute: 20, text: 'Test it' })],
      };
      const entries = entriesOf({
        view,
        missing,
        from: 20,
        reads: [20],
        said: [[21, 'It is tested.']],
      });

      expect(entries.map(({ answerGap }) => answerGap)).toEqual([missing, missing, null]);
      expect(entries.at(-1)?.answer?.line).toBe('It is tested.');
    },
  );

  it('is red when nobody put it right', () => {
    const view = gView({
      delegations: [
        gDelegation({
          key: 'a',
          role: 'reviewer',
          at: AT + MINUTE,
          runId: 'run-1',
          result: NOT_OK,
        }),
      ],
    });
    const entries = entriesOf({
      view,
      agents: [gAgent({ key: 'a' })],
      said: [[9, 'One credit is still missing.']],
    });

    expect(entries[0]?.state).toBe('notOk');
    expect(sentenceOf({ entries })).toBe('One agent ended not ok.');
  });

  type RepairCase = Readonly<{
    name: string;
    later: Parameters<typeof gDelegation>[0] | null;
    edits: ReadonlyArray<number>;
  }>;

  const REPAIRS: ReadonlyArray<RepairCase> = [
    {
      name: 'a later try of the same role',
      later: { key: 'b', role: 'reviewer', at: AT + 5 * MINUTE, runId: 'run-2' },
      edits: [],
    },
    {
      name: 'an agent that changed files after it',
      later: {
        key: 'b',
        role: 'implementer',
        at: AT + 5 * MINUTE,
        runId: 'run-2',
        result: CHANGED,
      },
      edits: [],
    },
    { name: 'the Lead itself', later: null, edits: [6] },
  ];

  it.each(REPAIRS)('is not red once $name put it right', ({ later, edits }) => {
    const wrong = gDelegation({
      key: 'a',
      role: 'reviewer',
      at: AT + MINUTE,
      runId: 'run-1',
      result: NOT_OK,
    });
    const view = gView({
      delegations: later === null ? [wrong] : [wrong, gDelegation(later)],
    });
    const entries = entriesOf({
      view,
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })],
      said: [[9, 'The credit is right now.']],
      edits,
    });

    expect(entries[0]?.state).toBe('done');
    expect(entries[0]?.rows[0]?.isRepaired).toBe(true);
    expect(sentenceOf({ entries })).not.toContain('not ok');
  });

  it('stays red while the Lead has not closed the request', () => {
    const view = gView({
      delegations: [
        gDelegation({
          key: 'a',
          role: 'tester',
          at: AT + MINUTE,
          runId: 'run-1',
          outcome: 'failed',
        }),
      ],
      results: [gResult({ runId: 'run-2', key: 'a', role: 'tester' })],
    });
    const entries = entriesOf({
      view,
      agents: [gAgent({ key: 'a', status: 'failed' })],
      edits: [6],
      mood: 'failed',
    });

    expect(entries[0]?.state).toBe('notOk');
  });

  it('counts a file once, and names a pull request once with its state of now', () => {
    const opened = resultOf({
      paths: ['postCredit.ts', 'applyCredit.ts'],
      added: 5,
      removed: 1,
      url: URL_318,
    });
    const view = {
      ...gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + MINUTE, runId: 'run-1', result: CHANGED }),
          gDelegation({ key: 'b', at: AT + 2 * MINUTE, runId: 'run-1', result: opened }),
          gDelegation({ key: 'c', at: AT + 12 * MINUTE, runId: 'run-2', result: opened }),
        ],
      }),
      requests: [ask({ minute: 10, text: 'Push again' })],
    };
    const [first, second] = entriesOf({
      view,
      agents: ['a', 'b', 'c'].map((key) => gAgent({ key })),
    });

    expect(first?.results.files).toMatchObject({ count: 2, added: 17, removed: 4 });
    expect(first?.results.requests).toEqual([
      { url: URL_318, label: '#318', state: 'open', mountId: null },
    ]);
    expect(second?.results.requests).toEqual([]);
  });

  it('finds the pull request the Lead opened itself in what it says', () => {
    const entries = entriesOf({ view: gView({}), said: [[3, 'I opened #318 for the credit.']] });

    expect(entries[0]?.results.requests.map(({ label }) => label)).toEqual(['#318']);
    expect(sentenceOf({ entries })).toBe('#318 is open.');
  });

  it('counts who works and who waits, and says no zero', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', state: 'running' }),
        gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', state: 'running' }),
        gDelegation({ key: 'c', at: AT + 3, runId: 'run-1', state: 'accepted' }),
      ],
      refusals: [gRefusal({ id: 'refusal-1', at: AT + 4, runId: 'run-9' })],
    });
    const entries = entriesOf({
      view,
      mood: 'live',
      agents: [
        gAgent({ key: 'a', status: 'running' }),
        gAgent({ key: 'b', status: 'running' }),
        gAgent({ key: 'c', status: 'pending' }),
      ],
    });

    expect(sentenceOf({ entries })).toBe(
      'Two agents are at work and one waits. One agent ended not ok.',
    );
    expect(entries[0]?.state).toBe('running');
  });

  it('leaves a later answered request alone while the agents of the first go on', () => {
    const view: AutoTreeView = {
      ...gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', state: 'running', step: '1' }),
        ],
      }),
      artifacts: [aLeadPlan({ steps: ['Count the calls', 'Write it down'] })],
      requests: [ask({ minute: 10, text: 'And who is over it today?' })],
    };
    const agents = [gAgent({ key: 'a', status: 'running' })];
    const answered = [[11, 'Two tenants are over it.']] as const;

    const [first, second] = entriesOf({ view, agents, mood: 'live', said: answered });
    expect([first?.state, second?.state]).toEqual(['running', 'done']);
    expect(first?.steps.map(({ title }) => title)).toEqual(['Count the calls', 'Write it down']);
    expect(second?.steps).toEqual([]);

    const waiting = entriesOf({ view, agents, mood: 'live' });
    expect(waiting.map(({ state }) => state)).toEqual(['running', 'running']);
  });

  it('says a run of plain answers in one sentence', () => {
    const view = { ...gView({}), requests: [ask({ minute: 10, text: 'And why?' })] };
    const said = [
      [1, 'It counts twice after a restart.'],
      [11, 'The file is read again.'],
    ] as const;

    expect(sentenceOf({ entries: entriesOf({ view, said }) })).toBe(
      'Your two requests are answered.',
    );
    expect(sentenceOf({ entries: entriesOf({ view, mood: 'live', said }) })).toBe(
      'The Lead is at work.',
    );
    expect(sentenceOf({ entries: entriesOf({ view, mood: 'stopped' }) })).toBe('You stopped it.');
  });

  it('gives a hundred requests their 118 agents, each once', () => {
    const keys = Array.from({ length: 118 }, (_, index) => `n${index}`);
    const view = {
      ...gView({
        delegations: keys.map((key, index) =>
          gDelegation({ key, at: AT + index * MINUTE + 1, runId: `run-${index}`, result: CHANGED }),
        ),
      }),
      requests: Array.from({ length: 99 }, (_, index) =>
        ask({ minute: index + 1, text: `Request ${index}` }),
      ),
    };
    const graph = graphOf({ view, agents: keys.map((key) => gAgent({ key })) });
    const speech = speechOf({
      said: Array.from(
        { length: 100 },
        (_, index) => [index + 0.5, 'The credit is right now.'] as const,
      ),
    });
    const entries = requestEntriesOf({ view, graph, speech, known: [], mood: 'over' });

    expect(entries).toHaveLength(100);
    expect(entries.flatMap(({ rows }) => rows)).toHaveLength(118);
  });
});
