import { describe, expect, it } from 'vitest';
import { parseChildClosing } from './closing';
import { AUTO_RESTART_NOTICE, buildDeliveryText, type WaitingReturn } from './delivery';
import { EMPTY_USER_FACTS, storedDeliveryOf } from './outboxPayload';
import { buildDelegationResult } from './result';

const result = buildDelegationResult({
  delegationId: 'delegation-1',
  attemptId: 'attempt-1',
  treeId: 'tree-1',
  generation: 1,
  childAgentId: 'agent-scout-1',
  role: 'scout',
  routing: { provider: 'anthropic', model: 'sonnet', effort: 'low', reason: 'cheap search' },
  exit: 'ok',
  isTimedOut: false,
  turns: 1,
  durationMs: 5_000,
  closing: parseChildClosing({
    text: 'Three callers.\n<<step-done id="agent-scout-1">>',
    childAgentId: 'agent-scout-1',
  }),
  summary: null,
  summarySource: 'child',
  changedFiles: [],
  checks: [],
  artifacts: [],
  artifactPersistence: 'not_applicable',
  isArtifactExpected: false,
  openQuestions: [],
  costUsd: 0.1,
});

const rows = [
  { id: 'outbox-1', payload: { kind: 'results', batchId: 'batch-1', results: [result] } },
  {
    id: 'outbox-2',
    payload: {
      kind: 'question',
      delegationId: 'delegation-2',
      attemptId: 'attempt-2',
      questionId: 'question-1',
      role: 'implementer',
      childAgentId: 'agent-implementer-1',
      text: 'Which   mount?',
      suggestedAnswers: ['a', 'b'],
      recommendedAnswer: 'a',
    },
  },
  {
    id: 'outbox-3',
    payload: { kind: 'user', text: 'also add tests', facts: EMPTY_USER_FACTS },
  },
  {
    id: 'outbox-4',
    payload: {
      kind: 'user',
      text: 'make step two shorter',
      facts: { ...EMPTY_USER_FACTS, focusArtifactId: 'artifact-plan-1', isAmbiguous: true },
    },
  },
];

const input = {
  ledgerBlock: 'Artifacts in this tree: None yet.',
  budgetLine: 'Budget for this conversation: 5.00 USD.',
  mountsLine: 'MOUNTS: mount-ledger (ledger-core, branch ak/ledger).',
  digestBlock: 'STATE OF THIS CONVERSATION\nNo agent is open.',
  artifactsBlock: '',
  rows,
  childLabels: new Map([['agent-scout-1', 'Scout 2']]),
  isRestart: false,
};

describe('the attachments the delivery names to the Lead', () => {
  const withImage = [
    {
      id: 'outbox-9',
      payload: {
        kind: 'user' as const,
        text: 'the nav looks wrong',
        facts: EMPTY_USER_FACTS,
        images: [
          {
            id: 'img-1',
            kind: 'image' as const,
            fileName: 'harborline-nav.png',
            mimeType: 'image/png',
            relPath: 'harborline-nav.png',
          },
        ],
      },
    },
  ];

  it('names each image of a user message by id and file name, without its bytes', () => {
    const text = buildDeliveryText({ ...input, rows: withImage });

    expect(text).toContain('attachments: img-1 (harborline-nav.png)');
  });

  it('gives the absolute path of an image stored in the session scratch folder', () => {
    const [row] = withImage;
    const text = buildDeliveryText({
      ...input,
      rows: [
        {
          id: 'outbox-9',
          payload: {
            ...row!.payload,
            images: [
              {
                ...row!.payload.images[0]!,
                relPath: '.goodboy/attachments/img-1-harborline-nav.png',
                dir: '/scratch/session-harborline',
              },
            ],
          },
        },
      ],
    });

    expect(text).toContain(
      'img-1 (harborline-nav.png) at /scratch/session-harborline/.goodboy/attachments/img-1-harborline-nav.png',
    );
  });

  it('never emits a relative attachment path when the folder is unknown', () => {
    const text = buildDeliveryText({ ...input, rows: withImage });

    expect(text).not.toContain('.goodboy/attachments');
    expect(text).not.toContain(' at ');
  });

  it('adds the block of the attachments still in play after the artifacts', () => {
    const text = buildDeliveryText({
      ...input,
      rows: withImage,
      attachmentsBlock: 'ATTACHMENTS STILL IN PLAY\n  img-1: harborline-nav.png (open)',
    });

    expect(text).toContain('img-1: harborline-nav.png (open)');
  });
});

describe('the message that delivers stored rows to Auto', () => {
  it('puts the ledger first, then results, questions and the user messages in order', () => {
    const text = buildDeliveryText(input);
    const order = [
      'Artifacts in this tree',
      'Budget for this conversation',
      'MOUNTS: mount-ledger (ledger-core, branch ak/ledger).',
      'RESULTS FROM YOUR AGENTS',
      'QUESTIONS FROM YOUR AGENTS',
      'MESSAGES FROM THE USER, OLDEST FIRST',
      'also add tests',
      'make step two shorter',
    ].map((part) => text.indexOf(part));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('is byte identical when built again from the same rows', () => {
    expect(buildDeliveryText(input)).toBe(buildDeliveryText({ ...input }));
  });

  it('carries the facts the app recorded when the user sent a message', () => {
    const text = buildDeliveryText(input);
    expect(text).toContain('the user had artifact artifact-plan-1 open');
    expect(text).toContain('ask the user');
  });

  it('never tells a Lead at level 4 or 5 to ask the user which artifact is meant', () => {
    for (const level of [4, 5] as const) {
      const text = buildDeliveryText({ ...input, level });
      expect(text).toContain('more than one artifact could be meant');
      expect(text).toContain('take the newest and say which in one line');
      expect(text).not.toContain('nothing says which: ask the user');
    }
    for (const level of [1, 2, 3] as const) {
      expect(buildDeliveryText({ ...input, level })).toContain('nothing says which: ask the user');
    }
  });

  it('names the id of each user message, so an approval can cite it', () => {
    const text = buildDeliveryText(input);
    expect(text).toContain('also add tests\n  message id: outbox-3');
    expect(text).toContain('make step two shorter\n  message id: outbox-4');
  });

  it('tells the Lead a plan waits without ordering a revise', () => {
    const text = buildDeliveryText({
      ...input,
      rows: [
        {
          id: 'outbox-9',
          payload: {
            kind: 'user',
            text: "I can't approve it, can't you run it yourself?",
            facts: { ...EMPTY_USER_FACTS, waitingPlan: { artifactId: 'plan-1', revision: 3 } },
          },
        },
      ],
    });
    expect(text).toContain("a plan waits for the user's approval: plan-1 v3");
    expect(text).toContain(
      '"action":"approve","artifact":"plan-1","revision":3,"message":"outbox-9"',
    );
    expect(text).toContain('if it asks a question, answer it and change nothing');
    expect(text).not.toContain('delegate one child');
    expect(text).not.toContain('this asks for changes');
  });

  it('orders a revise only for a change the app recorded as explicit', () => {
    const text = buildDeliveryText({
      ...input,
      rows: [
        {
          id: 'outbox-9',
          payload: {
            kind: 'user',
            text: 'Shorten step two',
            facts: {
              ...EMPTY_USER_FACTS,
              explicitChange: { artifactId: 'plan-1', baseRevision: 3, commentIds: [] },
            },
          },
        },
      ],
    });
    expect(text).toContain('this asks for changes to plan-1 v3');
    expect(text).toContain('delegate one child');
  });

  it('names each result with the label the user sees on its card', () => {
    const text = buildDeliveryText(input);
    expect(text).toContain('- Scout 2 (scout agent-scout-1, delegation-1): completed');
    expect(text).toContain('as the card of the agent that made it');
    const unnamed = buildDeliveryText({ ...input, childLabels: new Map() });
    expect(unnamed).toContain('- scout agent-scout-1 (delegation-1): completed');
  });

  it('names the question, its options and how to answer', () => {
    const text = buildDeliveryText(input);
    expect(text).toContain('(delegation delegation-2, question question-1)');
    expect(text).toContain('Which mount?');
    expect(text).toContain('options: a | b');
    expect(text).toContain('answer block for delegation delegation-2 and question question-1');
  });

  it('adds the restart notice first when the answer was cut short', () => {
    const text = buildDeliveryText({ ...input, isRestart: true });
    expect(text.startsWith(AUTO_RESTART_NOTICE)).toBe(true);
  });

  it('ignores a row whose payload it does not know', () => {
    const text = buildDeliveryText({ ...input, rows: [{ id: 'x', payload: { kind: 'other' } }] });
    expect(text).not.toContain('RESULTS');
  });

  it('reads back the delivery text stored on the first row', () => {
    expect(
      storedDeliveryOf({ value: { delivery: { text: 'hello', rowIds: ['a', 7, 'b'] } } }),
    ).toEqual({ text: 'hello', rowIds: ['a', 'b'] });
    expect(storedDeliveryOf({ value: { kind: 'user' } })).toBeNull();
  });

  it('reads the turn that took the delivery, and only a whole positive one', () => {
    const turns: ReadonlyArray<unknown> = [3, 0, '3'];
    const read = turns.map((turn) =>
      storedDeliveryOf({ value: { delivery: { text: 'hello', rowIds: ['a'], turn } } }),
    );
    expect(read).toEqual([
      { text: 'hello', rowIds: ['a'], turn: 3 },
      { text: 'hello', rowIds: ['a'] },
      { text: 'hello', rowIds: ['a'] },
    ]);
  });
});

describe('refusals and the state digest in a delivery', () => {
  const refusal = {
    kind: 'refusal',
    runId: 'run-1',
    action: 'delegate',
    code: 'budget',
    text: 'The budget left does not cover this batch.\nchild 1: budget',
  };

  it('shows a refusal with its code and per child lines, before the results', () => {
    const text = buildDeliveryText({
      ...input,
      rows: [...rows, { id: 'refusal-row', payload: refusal }],
    });

    expect(text).toContain('REFUSED, NOT DONE');
    expect(text).toContain('your delegate block was not started (budget):');
    expect(text).toContain('If your last reply told the user an agent started, tell them now');
    expect(text).toContain('  child 1: budget');
    expect(text.indexOf('REFUSED, NOT DONE')).toBeLessThan(
      text.indexOf('RESULTS FROM YOUR AGENTS'),
    );
  });

  it('tells the lead which children of a partly started block were not started, and that the rest was', () => {
    const text = buildDeliveryText({
      ...input,
      rows: [
        {
          id: 'partial-row',
          payload: {
            ...refusal,
            code: 'mount_unknown',
            text: 'child 2: that mount does not exist',
            isPartial: true,
          },
        },
      ],
    });

    expect(text).toContain('PARTLY STARTED');
    expect(text).toContain('your delegate block started, except these children (mount_unknown):');
    expect(text).toContain('  child 2: that mount does not exist');
    expect(text).toContain('Every other child of these blocks was started');
    expect(text).not.toContain('REFUSED, NOT DONE');
    expect(text).not.toContain('Nothing in these blocks was started');
  });

  it('reports a mounted row as done and never as a refused block', () => {
    const text = buildDeliveryText({
      ...input,
      rows: [
        {
          id: 'mounted-row',
          payload: {
            kind: 'refusal',
            runId: 'run-2',
            action: 'mount',
            code: 'mounted',
            text: 'Mounted notify-relay on branch ak/feat-new-explore. The folder is ready.',
          },
        },
      ],
    });

    expect(text).toContain('DONE\n- Mounted notify-relay on branch ak/feat-new-explore');
    expect(text).not.toContain('GOODBOY');
    expect(text).not.toContain('Tell the user it is done');
    expect(text).not.toContain('REFUSED, NOT DONE');
    expect(text).not.toContain('was not started');
  });

  it('places the digest and the artifact text around the results', () => {
    const text = buildDeliveryText({
      ...input,
      digestBlock: 'STATE OF THIS CONVERSATION\nOpen agents:',
      artifactsBlock: 'ARTIFACT artifact-1 (report) "Report" v1\nbody text',
    });

    const order = ['Budget for this', 'STATE OF THIS', 'RESULTS FROM', 'ARTIFACT artifact-1'].map(
      (part) => text.indexOf(part),
    );
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(order.every((index) => index >= 0)).toBe(true);
  });

  it.each([
    ['an empty cost', { ...result, cost: {} }],
    ['a null artifact', { ...result, artifacts: [null] }],
    ['an empty check', { ...result, verified: { ...result.verified, checks: [{}] } }],
    ['a question without text', { ...result, openQuestions: [{ questionId: 'question-1' }] }],
  ])('keeps a result with %s out of the full render', (_name, stored) => {
    const text = buildDeliveryText({
      ledgerBlock: '',
      budgetLine: '',
      mountsLine: '',
      digestBlock: '',
      artifactsBlock: '',
      childLabels: new Map(),
      isRestart: false,
      rows: [
        {
          id: 'outbox-partial',
          payload: { kind: 'results', batchId: 'batch-3', results: [stored] },
        },
      ],
    });
    expect(text).toContain(`- delegation ${result.delegationId}: `);
  });

  it('renders a result stored without its fields and never throws on it', () => {
    const text = buildDeliveryText({
      ledgerBlock: '',
      budgetLine: '',
      mountsLine: '',
      digestBlock: '',
      artifactsBlock: '',
      childLabels: new Map(),
      isRestart: false,
      rows: [
        {
          id: 'outbox-partial',
          payload: {
            kind: 'results',
            batchId: 'batch-2',
            results: [
              { outcome: 'stopped', reason: 'declined', delegationId: 'delegation-3' },
              null,
            ],
          },
        },
      ],
    });
    expect(text).toContain('- delegation delegation-3: stopped, declined');
    expect(text).toContain('- the result of one agent could not be read');
  });
});

describe('the WAITING FOR YOUR DECISION block', () => {
  const returned = buildDelegationResult({
    delegationId: 'delegation-5',
    attemptId: 'attempt-5',
    treeId: 'tree-1',
    generation: 1,
    childAgentId: 'agent-implementer-2',
    role: 'implementer',
    routing: { provider: 'anthropic', model: 'sonnet', effort: 'medium', reason: 'a code change' },
    exit: 'ok',
    isTimedOut: false,
    turns: 3,
    durationMs: 60_000,
    closing: parseChildClosing({
      text: 'Added the payments-api export without archived rows.\n<<step-done id="agent-implementer-2" status="returned" needs="decision">>\nShould archived rows of ledger-core be exported?',
      childAgentId: 'agent-implementer-2',
    }),
    summary: null,
    summarySource: 'child',
    changedFiles: [],
    checks: [],
    artifacts: [],
    artifactPersistence: 'not_applicable',
    isArtifactExpected: false,
    openQuestions: [],
    costUsd: 0.4,
  });

  type BuildParams = {
    readonly waiting: ReadonlyArray<WaitingReturn>;
  };

  const build = ({ waiting }: BuildParams) =>
    buildDeliveryText({
      ledgerBlock: 'LEDGER',
      budgetLine: '',
      mountsLine: '',
      digestBlock: '',
      artifactsBlock: '',
      childLabels: new Map([['agent-implementer-2', 'Harborline export']]),
      isRestart: false,
      rows: [],
      waiting,
    });

  it('opens the delivery with each return, its request and its report', () => {
    expect(
      build({
        waiting: [{ result: returned, returns: 1, isClosed: false, isRebriefClosed: false }],
      }),
    ).toMatchInlineSnapshot(`
      "WAITING FOR YOUR DECISION
      Each agent below came back to you and waits for your decision. Decide about each one: continue it with "retryOf", hand its task to another role with "replaces", release it with a release block, or ask the user with a propose block whose child names it with "retryOf" or "replaces". One you leave without a decision comes back next turn and counts as a turn without progress.
      - Harborline export (implementer agent-implementer-2), delegation delegation-5, came back once:
        it asks: Should archived rows of ledger-core be exported?
        it needs: a decision from you
        its report: Added the payments-api export without archived rows. Should archived rows of ledger-core be exported?

      LEDGER"
    `);
  });

  it('says when a return can no longer be continued or re-briefed', () => {
    const text = build({
      waiting: [{ result: returned, returns: 3, isClosed: true, isRebriefClosed: true }],
    });
    expect(text).toContain('came back 3 times');
    expect(text).toContain('so it cannot be continued');
    expect(text).toContain('handed to a new agent 3 times already');
    expect(text).toContain('a propose block whose child names it with "retryOf" or "replaces"');
  });

  it('leaves a repeated return out of the results block', () => {
    const text = buildDeliveryText({
      ledgerBlock: '',
      budgetLine: '',
      mountsLine: '',
      digestBlock: '',
      artifactsBlock: '',
      childLabels: new Map(),
      isRestart: false,
      rows: [
        {
          id: 'outbox-repeat',
          payload: {
            kind: 'results',
            batchId: 'batch-5',
            results: [returned],
            returnOf: 'delegation-5',
            isRepeat: true,
          },
        },
      ],
      waiting: [{ result: returned, returns: 1, isClosed: false, isRebriefClosed: false }],
    });
    expect(text).not.toContain('RESULTS FROM YOUR AGENTS');
    expect(text).toContain('WAITING FOR YOUR DECISION');
  });

  it('adds nothing when no return waits', () => {
    expect(build({ waiting: [] })).toBe('LEDGER');
  });
});
