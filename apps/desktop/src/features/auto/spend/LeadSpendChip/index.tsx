import { Fragment, useMemo } from 'react';
import { AnchoredPopover, Button, cn, formatUsd, tintClasses, useDropdown } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import type { AutoTreeId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { autoLimitOpenEvent } from '../../chat/autoLimitOpenEvent';
import { leadBudgetStepsOf } from '../../chat/leadBudgetStepsOf';
import { LeadBudgetRaiseForm } from '../../chat/LeadBudgetRaiseForm';
import { LeadLimitForm } from '../../chat/LeadLimitForm';
import { leadLimitFiguresOf } from '../../chat/leadLimitFiguresOf';
import { spentOfLimitTextOf } from '../../chat/spentOfLimitTextOf';
import { leadSpendToneOf } from '../leadSpendToneOf';
import { CoverageNotice } from '../../../../shared/components/CoverageNotice';
import { turnCoverageOf } from '../../../budget/turnCoverageOf';
import type { LeadSpendFigures } from '../../../session/glance/leadSpendRowsOf';

type Props = {
  readonly session: Session;
  readonly treeId: AutoTreeId;
  readonly facts: AutoBudgetFacts;
  readonly figures: LeadSpendFigures;
};

export const LeadSpendChip = ({ session, treeId, facts, figures }: Props) => {
  const sessionId = session.id;
  const dropdown = useDropdown({
    expectedHeight: 320,
    expectedWidth: 320,
    width: 'w-80',
    openEvent: autoLimitOpenEvent({ treeId }),
  });
  const turns = useAppStore(
    (state) =>
      (state.autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)?.tree
        .turnsUsed ?? 0,
  );
  const telemetry = useAppStore((state) => state.sessionTelemetry[sessionId]);
  const coverage = useMemo(() => turnCoverageOf({ records: telemetry ?? [] }), [telemetry]);
  const chipText = spentOfLimitTextOf({ facts });
  const tone = leadSpendToneOf({ facts });

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Spend"
      anchorClassName="inline-flex min-w-0"
      className="flex flex-col gap-default p-default"
      trigger={
        <Button
          size="xs"
          variant="setting"
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          aria-label={`Spent ${chipText}`}
          onClick={dropdown.toggle}
          data-spend-tone={tone ?? undefined}
          className={cn('min-w-0', dropdown.open && 'border-border bg-selected')}
        >
          <span
            className={cn(
              'min-w-0 truncate tabular-nums text-meta',
              tone === null ? 'text-foreground' : tintClasses(tone).text,
            )}
          >
            {formatUsd(facts.spentUsd)}
            {facts.capUsd === null ? null : (
              <span className="@max-lg:hidden">{` of ${formatUsd(facts.capUsd)}`}</span>
            )}
          </span>
        </Button>
      }
    >
      <dl
        data-spend-figures=""
        className="grid grid-cols-[auto_1fr] gap-x-default gap-y-0.5 text-meta tabular-nums"
      >
        {leadLimitFiguresOf({ facts, turns, requestUsd: figures.requestUsd }).map((figure) => (
          <Fragment key={figure.key}>
            <dt className="text-muted-foreground">{figure.label}</dt>
            <dd className="text-right text-foreground">{figure.value}</dd>
          </Fragment>
        ))}
      </dl>
      {figures.rows.length === 0 ? null : (
        <ul className="flex flex-col gap-0.5 text-meta tabular-nums">
          {figures.rows.map((row) => (
            <li key={row.key} className="flex items-baseline justify-between gap-tight">
              <span className="min-w-0 truncate text-muted-foreground">{row.label}</span>
              <span
                className={cn(
                  'shrink-0',
                  row.isWarning ? tintClasses('warning').text : 'text-foreground',
                )}
              >
                {row.value}
              </span>
            </li>
          ))}
        </ul>
      )}
      {facts.capUsd === null ? null : <CoverageNotice counts={coverage} />}
      {facts.capUsd === null ? null : (
        <LeadBudgetRaiseForm
          treeId={treeId}
          capUsd={facts.capUsd}
          stepsUsd={leadBudgetStepsOf({ capUsd: facts.capUsd })}
          sessionId={sessionId}
          onRaised={dropdown.close}
        />
      )}
      <LeadLimitForm session={session} treeId={treeId} facts={facts} isOpen={dropdown.open} />
    </AnchoredPopover>
  );
};
