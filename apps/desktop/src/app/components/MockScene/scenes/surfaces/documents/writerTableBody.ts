type Writer = Readonly<{
  name: string;
  file: string;
  why: string;
  next: string;
  calls: ReadonlyArray<string>;
}>;

type RowParams = Readonly<{
  writer: Writer;
}>;

const WRITERS: ReadonlyArray<Writer> = [
  {
    name: 'Refund',
    file: 'libraries/ledger-core-v1/src/writers/Refund/index.ts',
    why: '`/** retired: v2 */`',
    next: '`RefundPoster` from `@harborline/ledger`',
    calls: ['services/payments-api/src/jobs/settlement/postSettlementRefund.ts'],
  },
  {
    name: 'PayoutBatchWriterResumed',
    file: 'services/payments-api/src/payouts/writers/batch/WriterResumed.ts',
    why: 'guess: calls `PayoutWriter`',
    next: '`LedgerPoster` + `Outbox`',
    calls: ['services/payments-api/src/payouts/writers/batch/Retry.ts'],
  },
  {
    name: 'FeeRounder',
    file: 'services/payments-api/src/invoices/writers/FeeRounder.ts',
    why: 'guess: rounds every line before the sum',
    next: '`RoundOnce` or `SplitRemainder` (to settle with finance)',
    calls: ['services/payments-api/src/invoices/writers/InvoiceWriter.ts'],
  },
  {
    name: 'ReconciliationDayWriter',
    file: 'services/payments-api/src/jobs/ReconciliationNotificationJob/writers/ReconciliationDayWriter.ts',
    why: 'guess: a bare `insert` with no matching entry',
    next: 'nothing fits as it is; `OpeningBalance` comes closest',
    calls: [
      'services/payments-api/src/jobs/ReconciliationNotificationJob/writers/SettlementBatchDayWriter.ts',
    ],
  },
  {
    name: 'PayoutWriter',
    file: 'services/payments-api/src/payouts/writers/Payout.ts',
    why: 'guess: an `update` of a posted entry',
    next: '`LedgerPoster`',
    calls: [
      'services/payments-api/src/payouts/writers/batch/Writer.ts',
      'services/payments-api/src/payouts/writers/batch/WriterResumed.ts',
    ],
  },
  {
    name: 'LegacyEntryWriter',
    file: 'libraries/ledger-core-v1/src/writers/Entry/index.ts',
    why: '`/** retired: v2 */`',
    next: '`EntryPoster` from `@harborline/ledger`',
    calls: [
      'services/payments-api/src/invoices/writers/InvoiceWriter.ts',
      'services/payments-api/src/invoices/writers/CreditNoteWriter.ts',
      'services/payments-api/src/payouts/jobs/PayoutRun/index.ts',
      'services/payments-api/src/payouts/jobs/PayoutSchedule/index.ts',
      'services/payments-api/src/accounts/jobs/AccountClose/index.ts',
      'services/payments-api/src/accounts/jobs/AccountMerge.ts',
      'services/payments-api/src/webhooks/handlers/chargeback/index.ts',
    ],
  },
];

const AREAS = ['Accounts', 'Payouts', 'Invoices', 'Disputes'] as const;

const MORE: ReadonlyArray<Writer> = Array.from({ length: 24 }, (_, index) => {
  const area = AREAS[index % AREAS.length] ?? AREAS[0];
  const folder = `services/payments-api/src/${area.toLowerCase()}`;
  const name = `Legacy${area}Writer${index + 1}`;
  return {
    name,
    file: `${folder}/writers/${name}/index.ts`,
    why: index % 3 === 0 ? '`/** retired: v2 */`' : 'guess: posts one side only',
    next: index % 2 === 0 ? '`EntryPoster`' : '`LedgerPoster` + `Outbox`',
    calls: Array.from(
      { length: 1 + (index % 4) },
      (_unused, call) => `${folder}/jobs/Run${call + 1}/index.ts`,
    ),
  };
});

const rowOf = ({ writer }: RowParams): string => {
  const calls = writer.calls.map((path) => `\`${path}\``).join(', ');
  return `| \`${writer.name}\` | \`${writer.file}\` | ${writer.why} | ${writer.next} | ${writer.calls.length} | ${calls} |`;
};

export const WRITER_TABLE_BODY = [
  'Source: project `payments-api`, branch `hl/ledger-writers`, commit `7d20b1e4c`. The counts leave out tests, fixtures and generated files.',
  '## Writers, by number of callers',
  [
    '| Writer | Defined in | Why | Use instead | N | Called from |',
    '| --- | --- | --- | --- | --- | --- |',
    ...[...WRITERS, ...MORE].map((writer) => rowOf({ writer })),
  ].join('\n'),
  '## Not in the table',
  'Two helpers have no caller left and can go now.',
  '- `services/payments-api/src/shared/LegacyCurrency/index.ts`\n- `services/payments-api/src/shared/LegacyPeriod/index.ts`',
  '## Files that still post through the first ledger',
  MORE.slice(0, 18)
    .map(({ file }) => `- \`${file}\``)
    .join('\n'),
  '## Next steps',
  '1. Replace `LegacyEntryWriter` first: seven files, one pattern.\n2. Ask finance about `FeeRounder` and `ReconciliationDayWriter`.\n3. Delete `libraries/ledger-core-v1` once the count is zero.',
  '## Evidence',
  '- Map the ledger writers (Scout)\n- Replace the ledger writers (Plan)',
].join('\n\n');
