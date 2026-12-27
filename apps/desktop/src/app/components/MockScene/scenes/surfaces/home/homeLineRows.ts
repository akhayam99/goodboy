type Params = {
  readonly now: number;
};

type LineParams = {
  readonly session: string;
  readonly text: string;
};

const LINES: ReadonlyArray<LineParams> = [
  {
    session: 'onboarding-copy',
    text: 'The notice is written in three languages. The help center still needs the date of the first delayed payout.',
  },
  {
    session: 'settlement-rounding',
    text: 'The rounding is right in ledger-core and the totals add up to the cent. Still open: why the export of November skips the last day of the month when the time zone of the customer differs.',
  },
  {
    session: 'signing-secret',
    text: 'The new secret works in payments-api. The old one stays valid until Friday.',
  },
  {
    session: 'notify-backoff',
    text: 'Merchants get the warning one day before the hold. The email in notify-relay is not tested yet.',
  },
  {
    session: 'reconciliation-export',
    text: 'The export matches the ledger. The pull request waits for its merge.',
  },
];

export const homeLineRows = ({ now }: Params) =>
  LINES.map(({ session, text }) => ({
    session_id: `mock-board-session-${session}`,
    key: 'standing',
    value: JSON.stringify({ text, at: new Date(now - 60_000).toISOString() }),
    enabled: 1,
  }));
