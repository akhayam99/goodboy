import type { TeamChannel } from '../../../../../../features/team/rows/teamSnapshot';
import { sceneChannel } from '../../team/sceneChannel';
import { sceneMessage } from '../../team/sceneMessage';

type AgoParams = {
  readonly minutes: number;
};

type Params = {
  readonly me: string;
  readonly people: ReadonlyArray<string>;
  readonly tsAgo: (params: AgoParams) => string;
  readonly count: number;
};

const MINUTES_APART = 95;
const ASKED = [1, 6];

const TEXTS = [
  'The new webhook signature is on staging.',
  `https://runs.example.invalid/payments-api/${'settlement-export-of-harborline-'.repeat(8)}`,
  'Who owns the invoice template?',
  'Queue depth of notify-relay is back to normal.',
  'The snapshot of ledger-core for Cascadia is attached.',
];

export const teamListOfChannel = ({ me, people, tsAgo, count }: Params): TeamChannel =>
  sceneChannel({
    channelId: 'C-PAYMENTS',
    name: 'payments-api',
    threads: Array.from({ length: count }, (_, index) => ({
      head: sceneMessage({
        ts: tsAgo({ minutes: 4 + index * MINUTES_APART }),
        by: people[index % people.length] ?? me,
        text: ASKED.includes(index)
          ? `<@${me}> does the refund fix land before Friday?`
          : (TEXTS[index % TEXTS.length] ?? ''),
      }),
    })),
  });
