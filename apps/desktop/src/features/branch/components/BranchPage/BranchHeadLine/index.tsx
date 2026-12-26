import type { ReactNode } from 'react';
import { ICON_SIZE, TruncatedText, cn, tintClasses } from '@goodboy/ui';
import type { PullRequestPresentationState } from '../../../../../shared/utils/pullRequestPresentation';
import { pullRequestStateToneOf } from '../../../pullRequestStateToneOf';
import type { RequestVerdict } from '../../../requestVerdictOf';
import { VerdictStatus } from './VerdictStatus';

type Props = {
  readonly state: PullRequestPresentationState;
  readonly verdict: RequestVerdict;
  readonly number: string;
  readonly branch: string;
  readonly target: ReactNode;
};

export const BranchHeadLine = ({ state, verdict, number, branch, target }: Props) => {
  const { icon: Glyph, iconClass } = pullRequestStateToneOf({ state });
  return (
    <span
      data-request-state={state}
      data-branch-verdict={verdict.kind}
      data-tone={verdict.tone}
      className="flex min-h-6 min-w-0 items-center gap-tight"
    >
      <Glyph size={ICON_SIZE.control} aria-hidden className={cn('shrink-0', iconClass)} />
      <span
        className={cn(
          'min-w-0 shrink-0 truncate text-ui @max-[420px]/title:shrink',
          verdict.tone === 'neutral' ? 'text-foreground' : tintClasses(verdict.tone).text,
        )}
      >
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
};
