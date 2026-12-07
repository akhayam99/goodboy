import { Fragment } from 'react';
import { Button, cn, formatUsd, tintClasses, useDropdown } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import type { AutoTreeId, Session } from '@goodboy/types';
import { NAMES } from '../../../../../shared/utils/names';
import { useAppStore } from '../../../../../store';
import { autoLimitOpenEvent } from '../../../../auto/chat/autoLimitOpenEvent';
import { SettingChip } from '../../../../../shared/components/SettingChip';
import type { SettingWords } from '../../../../../shared/components/SettingChip/settingWords';
import type { LeadSpendFigures } from '../../../glance/leadSpendRowsOf';

type Props = {
  readonly session: Session;
  readonly treeId: AutoTreeId;
  readonly facts: AutoBudgetFacts;
  readonly figures: LeadSpendFigures;
};

type WordsParams = {
  readonly facts: AutoBudgetFacts;
};

const HELP = 'What this Lead and the agents it starts have spent.';

const limitWordsOf = ({ facts }: WordsParams): SettingWords => ({
  value: facts.capUsd === null ? 'none' : formatUsd(facts.capUsd),
  source: '',
  chain: 'The smallest limit pauses this Lead. Change the limit in the chat box.',
});

export const LeadSpendChip = ({ session, treeId, facts, figures }: Props) => {
  const sessionId = session.id;
  const words = limitWordsOf({ facts });
  const dropdown = useDropdown({ expectedHeight: 240, expectedWidth: 320, width: 'w-80' });
  const turns = useAppStore(
    (state) =>
      (state.autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)?.tree
        .turnsUsed ?? 0,
  );

  const openLimit = () => {
    dropdown.close();
    window.dispatchEvent(new Event(autoLimitOpenEvent({ treeId })));
  };

  return (
    <SettingChip
      dropdown={dropdown}
      label={NAMES.spendCap}
      title="Spend and limit"
      chipText={figures.chip}
      words={words}
      help={HELP}
      error={null}
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-meta tabular-nums">
        {figures.rows.map((row) => (
          <Fragment key={row.key}>
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd
              className={cn(
                'text-right',
                row.isWarning ? tintClasses('warning').text : 'text-foreground',
              )}
            >
              {row.value}
            </dd>
          </Fragment>
        ))}
        <dt className="text-muted-foreground">Counted to limit</dt>
        <dd className="text-right text-foreground">{formatUsd(facts.spentUsd)}</dd>
        <dt className="text-muted-foreground">Reserved</dt>
        <dd className="text-right text-foreground">{formatUsd(facts.reservedUsd)}</dd>
        {turns === 0 ? null : (
          <>
            <dt className="text-muted-foreground">Turns</dt>
            <dd className="text-right text-foreground">{turns}</dd>
          </>
        )}
      </dl>
      <Button variant="ghost" size="xs" onClick={openLimit}>
        Change the limit
      </Button>
    </SettingChip>
  );
};
