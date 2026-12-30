type CodeFinding = {
  readonly text: string;
  readonly place: string;
  readonly line: number;
};

export const CODE_FINDINGS: ReadonlyArray<CodeFinding> = [
  {
    text: 'The code retries in ledger-core/src/refund.ts:142 and gives up after 3000 ms.',
    place: 'ledger-core/src/refund.ts',
    line: 142,
  },
  {
    text: 'It is refused in payments-api/src/auth/login.ts:214.',
    place: 'payments-api/src/auth/login.ts',
    line: 214,
  },
  {
    text: 'Il codice arrotonda in ledger-core/src/refund.ts:142.',
    place: 'ledger-core/src/refund.ts',
    line: 142,
  },
  {
    text: 'It is confirmed at notify-relay/src/confirm.ts:318, with status 409.',
    place: 'notify-relay/src/confirm.ts',
    line: 318,
  },
  {
    text: 'Here the code calls next.js/server/token.ts:12.',
    place: 'next.js/server/token.ts',
    line: 12,
  },
];
