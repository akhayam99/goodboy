import type { ReactNode } from 'react';
import { StatusDot, TruncatedText } from '@goodboy/ui';
import type { RequestVerdict } from '../../../requestVerdictOf';
import { VerdictStatus } from './VerdictStatus';

type Props = {
  readonly verdict: RequestVerdict;
  readonly number: string;
  readonly branch: string;
  readonly target: ReactNode;
};

export const BranchHeadLine = ({ verdict, number, branch, target }: Props) => (
  <span
    data-branch-verdict={verdict.kind}
    data-tone={verdict.tone}
    className="flex min-w-0 items-center gap-tight"
  >
    {verdict.tone === 'neutral' ? null : <StatusDot tone={verdict.tone} />}
    <span className="min-w-0 shrink-0 truncate text-ui text-foreground @max-[420px]/title:shrink">
      {verdict.long}
    </span>
    <VerdictStatus verdict={verdict} />
    <span className="flex min-w-0 items-center gap-1">
      <span aria-hidden className="shrink-0">
        ·
      </span>
      <span className="shrink-0 tabular-nums @max-[560px]/title:hidden">{number}</span>
      {branch === '' ? null : (
        <>
          <span aria-hidden className="shrink-0 @max-[720px]/title:hidden">
            ·
          </span>
          <TruncatedText as="span" className="min-w-0 @max-[720px]/title:hidden">
            {branch}
          </TruncatedText>
        </>
      )}
      <span className="flex min-w-0 shrink-0 items-center">{target}</span>
    </span>
  </span>
);
