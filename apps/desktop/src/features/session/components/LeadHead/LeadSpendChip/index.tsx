import { Fragment } from 'react';
import { AnchoredPopover, Button, cn, tintClasses, useDropdown } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import type { AutoTreeId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { autoLimitOpenEvent } from '../../../../auto/chat/autoLimitOpenEvent';
import { leadBudgetStepsOf } from '../../../../auto/chat/leadBudgetStepsOf';
import { LeadBudgetRaiseForm } from '../../../../auto/chat/LeadBudgetRaiseForm';
import { leadLimitFiguresOf } from '../../../../auto/chat/leadLimitFiguresOf';
import { spentOfLimitTextOf } from '../../../../auto/chat/spentOfLimitTextOf';
import type { LeadSpendFigures } from '../../../glance/leadSpendRowsOf';

type Props = {
  readonly session: Session;
  readonly treeId: AutoTreeId;
  readonly facts: AutoBudgetFacts;
  readonly figures: LeadSpendFigures;
};

export const LeadSpendChip = ({ session, treeId, facts, figures }: Props) => {
  const sessionId = session.id;
  const dropdown = useDropdown({ expectedHeight: 240, expectedWidth: 320, width: 'w-80' });
  const turns = useAppStore(
    (state) =>
      (state.autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)?.tree
        .turnsUsed ?? 0,
  );
  const chipText = spentOfLimitTextOf({ facts });

  const openLimit = () => {
    dropdown.close();
    window.dispatchEvent(new Event(autoLimitOpenEvent({ treeId })));
  };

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
          className={cn(dropdown.open && 'border-border bg-selected')}
        >
          <span className="tabular-nums text-meta text-foreground">{chipText}</span>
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
      {facts.capUsd === null ? (
        <Button variant="quiet" size="xs" className="self-start" onClick={openLimit}>
          Change the limit
        </Button>
      ) : (
        <LeadBudgetRaiseForm
          treeId={treeId}
          capUsd={facts.capUsd}
          stepsUsd={leadBudgetStepsOf({ capUsd: facts.capUsd })}
          sessionId={sessionId}
          onRaised={dropdown.close}
        />
      )}
    </AnchoredPopover>
  );
};
