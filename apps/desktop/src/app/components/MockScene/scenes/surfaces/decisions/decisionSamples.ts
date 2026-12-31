import type {
  DecisionMain,
  DecisionQuiet,
} from '../../../../../../features/decisions/components/DecisionActs';

type Choice = Readonly<{
  value: string;
  label: string;
  isRecommended?: boolean;
}>;

export type DecisionSample = Readonly<{
  id: string;
  asker: string;
  question: string;
  short: string;
  detail?: string;
  command?: string;
  steps?: ReadonlyArray<string>;
  choices?: ReadonlyArray<Choice>;
  preset?: string;
  main: DecisionMain;
  quiet?: ReadonlyArray<DecisionQuiet>;
  isKeyAllowed: boolean;
}>;

type MainParams = {
  readonly label: string;
  readonly verb?: string;
};

const mainOf = ({ label, verb }: MainParams): DecisionMain => ({
  label,
  ...(verb !== undefined && { verb }),
  isBusy: false,
  isDisabled: false,
});

type QuietParams = {
  readonly label: string;
};

const quietOf = ({ label }: QuietParams): DecisionQuiet => ({ label, onSelect: () => undefined });

export const DECISION_SAMPLES: ReadonlyArray<DecisionSample> = [
  {
    id: 'question',
    asker: 'The Lead asks',
    question: 'What makes two webhooks the same event?',
    short: 'A question waits for you',
    choices: [
      { value: 'event', label: 'The event id of the processor', isRecommended: true },
      { value: 'invoice', label: 'The invoice and the amount' },
      { value: 'other', label: 'Something else' },
    ],
    main: mainOf({ label: 'Answer' }),
    quiet: [quietOf({ label: 'Let an agent decide' })],
    isKeyAllowed: true,
  },
  {
    id: 'next',
    asker: 'The Lead proposes',
    question: 'What comes next?',
    short: 'The next step waits for you',
    detail: 'The fix is in, and nobody has read it yet.',
    choices: [
      { value: 'review', label: 'Start a reviewer on the change', isRecommended: true },
      { value: 'pull', label: 'Go to the pull request' },
      { value: 'later', label: 'Not now' },
    ],
    preset: 'review',
    main: mainOf({ label: 'Continue' }),
    isKeyAllowed: true,
  },
  {
    id: 'plan',
    asker: 'The Lead asks',
    question: 'Approve the plan?',
    short: 'The plan waits for you',
    detail: 'Credit every event once. Changes payments-api and notify-relay.',
    steps: [
      'Store the event id with each credit',
      'Show a retried delivery as one row',
      'Test one event that arrives three times',
    ],
    main: mainOf({ label: 'Approve and build' }),
    quiet: [quietOf({ label: 'Read the plan' })],
    isKeyAllowed: true,
  },
  {
    id: 'permission',
    asker: 'The Implementer asks, in payments-api',
    question: 'Run this command?',
    short: 'A permission is needed',
    detail: 'It changes the test database on this Mac.',
    command: 'pnpm db:migrate --env test',
    main: mainOf({ label: 'Allow and continue' }),
    quiet: [quietOf({ label: 'Always allow here' }), quietOf({ label: 'Deny' })],
    isKeyAllowed: true,
  },
  {
    id: 'push',
    asker: 'The Lead asks, in ledger-core',
    question: 'Force push hl/retry-window?',
    short: 'A push waits for you',
    detail: 'It replaces 3 commits on origin. Goodboy keeps a backup.',
    main: mainOf({ label: 'Force push' }),
    quiet: [quietOf({ label: "Don't push" })],
    isKeyAllowed: false,
  },
  {
    id: 'site',
    asker: 'The Lead proposes',
    question: 'Open analytics.acme.test and read last week?',
    short: 'A site waits for you',
    detail: 'A Scout clicks and types there. It asks before a button that may send, pay or delete.',
    main: mainOf({ label: 'Open the site' }),
    quiet: [quietOf({ label: 'Not now' })],
    isKeyAllowed: true,
  },
  {
    id: 'limit',
    asker: 'The run is paused',
    question: 'The run reached its limit of $10.00. Raise it?',
    short: 'The run reached its limit',
    choices: [
      { value: '15', label: 'To $15.00' },
      { value: '20', label: 'To $20.00' },
      { value: '35', label: 'To $35.00' },
    ],
    preset: '15',
    main: mainOf({ label: 'Raise and continue' }),
    quiet: [quietOf({ label: 'Stop run' })],
    isKeyAllowed: false,
  },
  {
    id: 'project',
    asker: 'The Lead asks',
    question: 'In which project is the refund code?',
    short: 'A project is needed',
    choices: [
      { value: 'payments-api', label: 'payments-api' },
      { value: 'ledger-core', label: 'ledger-core' },
      { value: 'another', label: 'Another project' },
    ],
    main: mainOf({ label: 'Use this one' }),
    isKeyAllowed: true,
  },
  {
    id: 'nothing-started',
    asker: 'The run is on hold',
    question: 'No agent could start. Try again?',
    short: 'Nothing could start',
    detail: 'Both providers are signed out. Sign in to one, or write what to change.',
    main: mainOf({ label: 'Retry the request' }),
    isKeyAllowed: true,
  },
  {
    id: 'merged',
    asker: 'Your message waits',
    question: 'This branch is merged. Where should the work go?',
    short: 'Your message waits',
    choices: [
      { value: 'new', label: 'A new run, on a new branch' },
      { value: 'here', label: 'Continue here' },
    ],
    preset: 'new',
    main: mainOf({ label: 'Continue' }),
    isKeyAllowed: true,
  },
];
