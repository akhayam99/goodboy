import { Fragment } from 'react';
import { cn, formatUsd, tintClasses, useDropdown } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import type { AutoTreeId, Session } from '@goodboy/types';
import { NAMES } from '../../../../../shared/utils/names';
import { undoable } from '../../../../../shared/utils/undoable';
import { useAppStore } from '../../../../../store';
import { autoLimitOpenEvent } from '../../../../auto/chat/autoLimitOpenEvent';
import { useAutoTreeCap } from '../../../../auto/chat/useAutoTreeCap';
import { useAutoTreeLimit } from '../../../../auto/useAutoTreeLimit';
import { pausingSessionCapOf } from '../../../../budget/pausingSessionCapOf';
import { openRunDefaults } from '../../../../settings/openRunDefaults';
import { SettingChip } from '../../../../../shared/components/SettingChip';
import { autoLimitWordsOf } from '../autoLimitWordsOf';
import type { LeadSpendFigures } from '../../../glance/leadSpendRowsOf';
import { LimitAmountForm } from '../../../../../shared/components/SettingChip/LimitAmountForm';
import { useLimitAmountDraft } from '../../../../../shared/hooks/useLimitAmountDraft';

type Props = {
  readonly session: Session;
  readonly treeId: AutoTreeId;
  readonly facts: AutoBudgetFacts;
  readonly figures: LeadSpendFigures;
};

type ApplyParams = {
  readonly usd: number | null;
};

const HELP =
  'What this Lead and the agents it starts may spend. The smallest limit pauses it. Applies when you press Enter or close.';

export const LeadSpendChip = ({ session, treeId, facts, figures }: Props) => {
  const sessionId = session.id;
  const workspaceId = session.workspaceId;
  const workspaceName = useAppStore(
    (state) =>
      state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'the workspace',
  );
  const sessionCapUsd = useAppStore((state) =>
    pausingSessionCapOf({ budget: state.sessionBudgets[sessionId] }),
  );
  const workspaceLimitUsd = useAutoTreeLimit({ workspaceId }).view.usd;
  const words = autoLimitWordsOf({ facts, sessionCapUsd, workspaceLimitUsd, workspaceName });
  const dropdown = useDropdown({
    expectedHeight: 240,
    expectedWidth: 320,
    width: 'w-80',
    openEvent: autoLimitOpenEvent({ treeId }),
  });
  const save = useAutoTreeCap({ sessionId, treeId });
  const turns = useAppStore(
    (state) =>
      (state.autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)?.tree
        .turnsUsed ?? 0,
  );
  const capOf = (): number | null =>
    (useAppStore.getState().autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)
      ?.budget?.capUsd ?? null;

  const apply = async ({ usd }: ApplyParams): Promise<string | null> => {
    const isOverSession = sessionCapUsd !== null && (usd === null || usd > sessionCapUsd);
    if (isOverSession) {
      return `The session limit is ${formatUsd(sessionCapUsd)} and comes first. Raise it first.`;
    }
    const previous = facts.capUsd;
    const failure = await save({ expectedCapUsd: previous, capUsd: usd });
    if (failure !== null) {
      return failure;
    }
    undoable({
      message: 'Lead limit changed.',
      conflictMessage: 'The Lead limit changed again, so Undo was skipped.',
      isCurrent: () => capOf() === usd,
      undo: async () => {
        const undone = await save({ expectedCapUsd: usd, capUsd: previous });
        if (undone !== null) {
          throw new Error(undone);
        }
      },
    });
    return null;
  };

  const draft = useLimitAmountDraft({
    reportTo: { sessionId },
    currentUsd: facts.capUsd,
    isOpen: dropdown.open,
    failureTitle: "Couldn't change the Lead limit",
    apply,
  });

  return (
    <SettingChip
      dropdown={dropdown}
      label={NAMES.spendCap}
      title="Spend and limit"
      chipText={figures.chip}
      words={words}
      help={HELP}
      error={draft.error}
      onOpenSource={openRunDefaults}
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
      <LimitAmountForm label="Limit for this Lead" inputId={`auto-limit-${treeId}`} draft={draft} />
    </SettingChip>
  );
};
