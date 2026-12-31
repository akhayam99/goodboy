import { bugAccountLinesOf } from '../../../../bug/bugAccountLinesOf';
import type { BugAccount } from '../../../../bug/bugLookTypes';
import { LookFact } from './LookFact';

type Props = { readonly account: BugAccount };

export const LookAccountLines = ({ account }: Props) => (
  <dl className="flex min-w-0 flex-col gap-tight">
    {bugAccountLinesOf({ account }).map(({ label, text }) => (
      <LookFact key={label} label={label}>
        {text}
      </LookFact>
    ))}
  </dl>
);
