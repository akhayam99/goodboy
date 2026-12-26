export const STORY_ISSUE = {
  identifier: 'HBL-412',
  title: 'Retried webhooks post a second credit',
  description: [
    'When the payment processor retries a webhook, payments-api posts the credit again. The account is credited twice for one delivery.',
    '',
    'Seen on two accounts since the last release. The retry carries the same delivery id, so the second credit should be refused.',
  ].join('\n'),
} as const;

export const STORY_TASK = [STORY_ISSUE.title, 'Find why, fix it and add a test.'].join('\n\n');

export const STORY_QUESTION = {
  text: 'What should a repeated webhook return?',
  options: ['Return the original credit', 'Reject it with a 409', 'Return 200 and log a warning'],
  recommended: 'Return the original credit',
} as const;

export const STORY_PLANNER = {
  command: 'rg -n "applyWebhook|postEntry" payments-api/src ledger-core/src',
  output: 'payments-api/src/webhooks/applyWebhook.ts\nledger-core/src/postings/postEntry.ts',
  planned: 'The plan is written. Three steps, and only payments-api changes.',
  revised: 'Plan 2 has one more step. A unique key stops the second one, even at the same moment.',
} as const;

export const STORY_CHANGE = 'Also test two webhooks that arrive at the same moment.';

export const STORY_PLAN = {
  title: 'Credit every event once',
  goal: 'A redelivered webhook must credit the account once. A repeated event id returns the original credit, and ledger-core keeps one posting per event id.',
  steps: [
    {
      id: '1',
      title: 'Store the event id with each credit',
      instructions: 'Write it in the credit transaction, under a unique key.',
    },
    {
      id: '2',
      title: 'Check that the ledger keeps one posting',
      instructions: 'Read every path that posts in ledger-core. Change nothing there.',
    },
    {
      id: '3',
      title: 'Test one event that arrives three times',
      instructions: 'The account holds one credit after the third delivery.',
    },
  ],
  added: {
    id: '4',
    title: 'Test two that arrive at the same moment',
    instructions: 'Deliver the same event twice at once. One credit is posted.',
  },
} as const;

export const STORY_LEAD = {
  first:
    'This moves money, so nothing is written until you approve a plan. A Scout looks for the cause first.',
  asking:
    'Found it. The guard compares delivery ids, and every retry gets a new one. One decision before the plan.',
  planning: 'Then a repeated webhook changes nothing. A Planner writes the plan.',
  planned: 'The plan is ready. Approve it and I start, or tell me what to change.',
  changing: 'Good point. The Planner adds it to the plan.',
  revised: 'Plan 2 has your test as its last step. Approve it and I start.',
  approved:
    'Plan approved. An Implementer works in payments-api while a Scout reads ledger-core. Then a Tester runs both tests.',
  final:
    'Fixed. A retry now finds the event id of the first credit and stops there, also when two arrive at the same moment. Three files changed in payments-api, and all tests pass.',
} as const;

export const STORY_REVIEW = {
  prTitle: 'Return the original credit for a repeated webhook',
  comment:
    'Please add a regression test that restarts the worker between two deliveries of the same event id.',
  path: 'test/webhooks/redelivery.test.ts',
  line: 21,
  reviewer: 'nadia-p',
  summary:
    'redelivery.test.ts now restarts the worker between two deliveries of the same event id and expects one credit. The suite passes, and a reply is drafted for nadia-p.',
  narration: 'Adding a test that restarts the worker between two deliveries of the same event id.',
  testCommand: 'pnpm vitest run redelivery',
  testOutput: '7 passed',
  reply:
    'Added a regression test that restarts the worker between two deliveries of the same event id. It expects one credit.',
  diff: [
    'diff --git a/test/webhooks/redelivery.test.ts b/test/webhooks/redelivery.test.ts',
    '--- a/test/webhooks/redelivery.test.ts',
    '+++ b/test/webhooks/redelivery.test.ts',
    "@@ -18,3 +18,14 @@ describe('redelivery', () => {",
    "   it('credits once for three deliveries', async () => {",
    '     expect(await creditsFor(account)).toBe(1);',
    '   });',
    '+',
    "+  it('credits once when the worker restarts between deliveries', async () => {",
    '+    await deliver(event);',
    '+    await restartWorker();',
    '+    await deliver(event);',
    '+    expect(await creditsFor(account)).toBe(1);',
    '+  });',
    ' });',
  ].join('\n'),
} as const;
