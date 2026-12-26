import { Check, CircleDashed, X } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, tintClasses } from '@goodboy/ui';
import type { CardChecks } from './cardChecksOf';

export type CardFacts = Readonly<{
  diff: Readonly<{ additions: number; deletions: number }> | null;
  checks: CardChecks | null;
}>;

type Props = {
  readonly facts: CardFacts;
};

const CHECK_ICON = {
  failed: X,
  running: CircleDashed,
  passed: Check,
} as const satisfies Record<CardChecks['state'], typeof X>;

export const CardFactsLine = ({ facts }: Props) => {
  const { diff, checks } = facts;
  if (diff === null && checks === null) {
    return null;
  }
  const CheckIcon = checks === null ? null : CHECK_ICON[checks.state];
  return (
    <span
      data-slot="card-facts"
      className="flex min-w-0 flex-wrap items-center gap-x-tight gap-y-1 text-meta tabular-nums text-muted-foreground"
    >
      {diff === null ? null : (
        <span className="flex shrink-0 items-center gap-1">
          <span className="text-success">{`+${diff.additions}`}</span>
          <span className="text-danger">{`-${diff.deletions}`}</span>
        </span>
      )}
      {checks === null || CheckIcon === null ? null : (
        <span
          data-checks={checks.state}
          className={cn('flex shrink-0 items-center gap-1', tintClasses(checks.tone).text)}
        >
          <CheckIcon size={ICON_SIZE.row} aria-hidden />
          {checks.words}
        </span>
      )}
    </span>
  );
};
