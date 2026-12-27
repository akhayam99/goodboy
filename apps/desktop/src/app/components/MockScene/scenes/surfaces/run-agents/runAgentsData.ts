import type { PullRequestStateKind } from '@goodboy/types';

export type RunAgentSpec = Readonly<{
  number: string;
  role: string;
  task: string;
  said: string;
  minutes: number;
  state?: 'done' | 'running' | 'asking' | 'notOk' | 'waiting';
  step?: number;
  files?: readonly [count: number, added: number, removed: number];
  report?: string;
  plan?: string;
  permission?: string;
  tool?: Readonly<{ name: string; input: Readonly<Record<string, string>> }>;
  model?: 'other';
  replaces?: string;
  unanswered?: ReadonlyArray<string>;
}>;

export type RunAskSpec = Readonly<{
  text: string;
  at: string;
  answer: string | null;
  requestNumber?: number;
  agents: ReadonlyArray<RunAgentSpec>;
}>;

export type RunSpec = Readonly<{
  title: string;
  isLive: boolean;
  startedAt: string;
  spentUsd: number;
  capUsd: number;
  steps: ReadonlyArray<string>;
  request: Readonly<{ number: number; state: PullRequestStateKind }> | null;
  question: string | null;
  asks: ReadonlyArray<RunAskSpec>;
}>;

const FINISHED: RunSpec = {
  title: 'Why does a retried webhook post a second credit?',
  isLive: false,
  startedAt: '09:12',
  spentUsd: 6.12,
  capUsd: 20,
  steps: [
    'Find where the second credit comes from',
    'Store the event id with each credit',
    'Test the retry path',
    'Review it and open the pull request',
  ],
  request: { number: 318, state: 'open' },
  question: null,
  asks: [
    {
      text: 'Why does a retried webhook post a second credit? Fix it, and add a test that sends the same event more than once.',
      at: '09:12',
      answer:
        'Fixed. Pushed as 4f2c91e to `hl/fix-duplicate-credit`.\n\nA retry sends the same event with a new delivery id, and we compared the delivery id. Now each credit keeps the event id and a second one is refused.\n\n- The check runs in the same transaction as the credit.\n- The test sends one event three times and finds one credit.',
      agents: [
        {
          number: '1',
          role: 'scout',
          task: 'Trace where a retried webhook posts',
          said: 'applyWebhook compares the delivery id, which changes at every retry.',
          minutes: 6,
          step: 1,
        },
        {
          number: '2',
          role: 'planner',
          task: 'Plan the event id on each credit',
          said: 'Four steps: the column, the check, the test, the review.',
          minutes: 9,
          step: 2,
        },
        {
          number: '3',
          role: 'implementer',
          task: 'Store the event id with each credit',
          said: 'The check runs in the same transaction as the credit. Branch hl/fix-duplicate-credit at 4f2c91e.',
          minutes: 31,
          step: 2,
          files: [6, 118, 37],
        },
        {
          number: '4',
          role: 'tester',
          task: 'Send one event three times',
          said: 'One credit row, three answers with 200. 38 tests pass.',
          minutes: 12,
          step: 3,
          files: [1, 24, 0],
        },
      ],
    },
    {
      text: 'does notify-relay have the same problem?',
      at: '10:20',
      answer: 'No. It only shows the state that payments-api keeps, and it never writes a credit.',
      agents: [],
    },
    {
      text: 'ok open the pull request',
      at: '10:24',
      answer: '#318 is open, with the test. Seven checks passed. Robin is asked for a review.',
      requestNumber: 318,
      agents: [],
    },
    {
      text: 'what about the credits we already posted twice in November? find them',
      at: '11:02',
      answer:
        '14 merchants have a second credit from November, 2,310.40 euro in all. The list says which event and which day. Nothing was changed in the ledger.',
      agents: [
        {
          number: '5',
          role: 'scout',
          task: 'List the merchants with a second credit',
          said: '14 merchants, 16 credits, 2,310.40 euro.',
          minutes: 18,
          report: 'Second credits in November',
        },
        {
          number: '5.1',
          role: 'reviewer',
          task: 'Check the list against the ledger',
          said: 'The 16 credits are all in the ledger.',
          minutes: 7,
        },
      ],
    },
    {
      text: 'how long did the backfill take last time?',
      at: '12:40',
      answer: '41 minutes, on 3 October, for two months of events.',
      agents: [],
    },
    {
      text: 'write what we tell these merchants, in English and Italian, and check the amounts again',
      at: '13:31',
      answer:
        'Two texts are ready. The check found one wrong amount, for one merchant, and it is corrected in both.',
      agents: [
        {
          number: '6',
          role: 'scribe',
          task: 'Write the message to the merchants',
          said: 'One text in English, one in Italian.',
          minutes: 11,
          report: 'What we tell the 14 merchants',
        },
        {
          number: '6.1',
          role: 'reviewer',
          task: 'Check every amount in the message',
          said: 'One amount was 114.00 and has to be 141.00.',
          minutes: 6,
          state: 'notOk',
        },
        {
          number: '6.2',
          role: 'reviewer',
          task: 'Check every amount in the message',
          said: 'All 14 amounts match the ledger.',
          minutes: 5,
        },
      ],
    },
    {
      text: 'great, thanks. is anything still running?',
      at: '14:20',
      answer: 'No. #318 waits for the review, and nothing else is open.',
      agents: [],
    },
  ],
};

const RUNNING: RunSpec = {
  title: 'Per-tenant limits on the public API',
  isLive: true,
  startedAt: '14:10',
  spentUsd: 4.8,
  capUsd: 20,
  steps: [
    'Read how the gateway counts calls today',
    'Count calls for each tenant',
    'Answer 429 with the time to wait',
    'Test it with three tenants at once',
    'Write it down for the merchants',
  ],
  request: null,
  question: 'Does a tenant see its limit before it is reached, or only after?',
  asks: [
    {
      text: 'Each tenant gets its own limit on the public API, with a clear answer when it is over. Keep the global one.',
      at: '14:10',
      answer:
        'The plan has five steps. The count is built and tested. Three agents write the answer and the tests now, and I need one decision from you.',
      agents: [
        {
          number: '1',
          role: 'scout',
          task: 'Read how the gateway counts calls',
          said: 'One counter in memory, one for the whole gateway.',
          minutes: 5,
          step: 1,
        },
        {
          number: '2',
          role: 'scout',
          task: 'Read the plans and their limits',
          said: 'Three plans, two have a limit in the contract.',
          minutes: 4,
          step: 1,
        },
        {
          number: '3',
          role: 'planner',
          task: 'Plan the counter and the answer',
          said: 'Five steps.',
          minutes: 8,
          step: 1,
        },
        {
          number: '4',
          role: 'implementer',
          task: 'Count calls for each tenant',
          said: 'The counter lives in the shared store and survives a restart.',
          minutes: 34,
          step: 2,
          files: [9, 271, 48],
        },
        {
          number: '4.1',
          role: 'reviewer',
          task: 'Check the counter with two gateways',
          said: 'Two gateways count the same calls once.',
          minutes: 9,
          step: 2,
        },
        {
          number: '5',
          role: 'implementer',
          task: 'Answer 429 with the time to wait',
          said: '',
          tool: { name: 'Edit', input: { file_path: 'src/limits/limitAnswer.ts' } },
          minutes: 12,
          step: 3,
          state: 'running',
        },
        {
          number: '6',
          role: 'implementer',
          task: 'Show the limit in the tenant page',
          said: '',
          minutes: 7,
          step: 3,
          state: 'asking',
        },
        {
          number: '7',
          role: 'tester',
          task: 'Send calls from three tenants at once',
          said: '',
          tool: { name: 'Bash', input: { command: 'pnpm test limits' } },
          minutes: 6,
          step: 4,
          state: 'running',
        },
        {
          number: '8',
          role: 'tester',
          task: 'Restart the gateway in the middle',
          said: 'The test store did not start.',
          minutes: 3,
          step: 4,
          state: 'notOk',
        },
        {
          number: '9',
          role: 'tester',
          task: 'Restart the gateway in the middle, again',
          said: '',
          tool: { name: 'Read', input: { file_path: 'src/limits/store.test.ts' } },
          minutes: 1,
          step: 4,
          state: 'running',
          model: 'other',
          replaces: '8',
        },
        {
          number: '10',
          role: 'scribe',
          task: 'Write the page about limits',
          said: '',
          minutes: 0,
          step: 5,
          state: 'waiting',
        },
        {
          number: '11',
          role: 'reviewer',
          task: 'Read all of it before the pull request',
          said: '',
          minutes: 0,
          step: 5,
          state: 'waiting',
        },
      ],
    },
    {
      text: 'which tenants would be over the limit today?',
      at: '15:32',
      answer:
        'Two, if the numbers of last week hold: they reach 130 and 112 per cent at the end of the day.',
      agents: [
        {
          number: '12',
          role: 'scout',
          task: 'Compare last week with the new limits',
          said: 'Two tenants of 212.',
          minutes: 8,
          report: 'Tenants near the limit',
        },
      ],
    },
  ],
};

const SMALL: RunSpec = {
  title: 'Rename the retry limit in the settings page',
  isLive: false,
  startedAt: '16:05',
  spentUsd: 0.38,
  capUsd: 20,
  steps: [],
  request: { number: 331, state: 'draft' },
  question: null,
  asks: [
    {
      text: 'Call it "How often we try again" and fix the help text under it.',
      at: '16:05',
      answer:
        'Done, in both languages. The old name was also in one test, and it is changed there too. #331 is a draft.',
      requestNumber: 331,
      agents: [
        {
          number: '1',
          role: 'implementer',
          task: 'Rename the label and the help text',
          said: 'Four files, two languages.',
          minutes: 8,
          files: [4, 11, 9],
          unanswered: [
            'pnpm --filter @harborline/payments-api exec tsx scripts/i18n/rebuild-catalog.ts --locale en,it --write --report .reports/i18n.json && pnpm --filter @harborline/payments-api test -- --run settings',
            'pnpm lint',
          ],
        },
        {
          number: '1.1',
          role: 'reviewer',
          task: 'Look for the old name',
          said: 'The old name is gone.',
          minutes: 3,
          unanswered: ['pnpm test'],
        },
      ],
    },
  ],
};

const FORTY_ROLES = ['implementer', 'tester', 'reviewer', 'scout', 'scribe'] as const;

const FORTY_STATE: Readonly<Record<number, RunAgentSpec['state']>> = {
  18: 'asking',
  23: 'notOk',
  31: 'notOk',
  35: 'waiting',
  36: 'waiting',
  37: 'running',
  38: 'running',
  39: 'running',
  40: 'running',
};

const fortyAgents = (): ReadonlyArray<RunAgentSpec> =>
  Array.from({ length: 40 }, (_, index): RunAgentSpec => {
    const number = index + 1;
    const state = FORTY_STATE[number] ?? 'done';
    const merchant = `HB-${1209 + number}`;
    const tasks = [
      `Compare the export of merchant ${merchant}`,
      `Round the total once for merchant ${merchant}`,
      `reconcile_settlement_export_against_ledger_snapshot_${merchant}`,
    ];
    return {
      number: String(number),
      role: FORTY_ROLES[index % FORTY_ROLES.length] ?? 'scout',
      task: tasks[index % tasks.length] ?? merchant,
      said:
        state === 'notOk'
          ? 'Read 4f2c91e. The statement of March is missing, so this merchant could not be compared.'
          : 'The totals match the statement of the last twelve months.',
      minutes: 3 + ((index * 7) % 19),
      state,
      ...(state === 'done' && index % 3 === 0 && { files: [3, 40 + index, 12] as const }),
      ...(state === 'running' && {
        tool: { name: 'Edit', input: { file_path: `src/export/round${merchant}.ts` } },
      }),
      ...(number === 1 && { report: 'Merchants that still differ' }),
    };
  });

const FORTY: RunSpec = {
  title:
    "Correggere l'arrotondamento dell'esportazione mensile dei pagamenti per i commercianti con più di una valuta",
  isLive: true,
  startedAt: '07:40',
  spentUsd: 48.3,
  capUsd: 60,
  steps: [],
  request: null,
  question:
    'The contract of this merchant names a currency that the ledger does not have. Do I add it with two decimals like the others, or leave this merchant out and write down why?',
  asks: [
    {
      text: 'The monthly export rounds every line to two decimals and then adds the lines up, while the ledger adds the exact amounts and rounds the total once. For merchants with more than one currency the two numbers can differ by a few cents, and the finance team corrects them by hand on the first day of the month. Change it for every merchant, one at a time, compare each with the statement of the last twelve months, and tell me which ones still differ after that and why they do.',
      at: '07:40',
      answer:
        '31 of 40 merchants are done and match their statement. Two differ by a cent because the statement itself was rounded twice. The others are at work, and one needs you before I go on with it, because its contract names a currency that we do not have in the ledger yet.',
      agents: fortyAgents(),
    },
  ],
};

const WAITING: RunSpec = {
  ...RUNNING,
  asks: RUNNING.asks.map((ask) => ({
    ...ask,
    agents: ask.agents.map((agent) => ({
      ...agent,
      ...(agent.number === '7' && { permission: 'pnpm --filter payments-api test:limits' }),
      ...(agent.number === '3' && { plan: 'A limit for each tenant' }),
    })),
  })),
};

export const RUN_AGENTS_DATA = {
  finished: FINISHED,
  running: RUNNING,
  waiting: WAITING,
  small: SMALL,
  forty: FORTY,
} as const satisfies Readonly<Record<string, RunSpec>>;

export type RunAgentsVariant = keyof typeof RUN_AGENTS_DATA;
