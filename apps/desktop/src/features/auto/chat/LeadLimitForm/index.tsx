import { FieldError } from '@goodboy/ui';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import type { AutoTreeId, Session } from '@goodboy/types';
import { LimitAmountForm } from '../../../../shared/components/SettingChip/LimitAmountForm';
import { undoable } from '../../../../shared/utils/undoable';
import { useAppStore } from '../../../../store';
import { useLimitAmountDraft } from '../../../../shared/hooks/useLimitAmountDraft';
import { pausingSessionCapOf } from '../../../budget/pausingSessionCapOf';
import { useAutoTreeLimit } from '../../useAutoTreeLimit';
import { autoLimitWordsOf } from '../autoLimitWordsOf';
import { sessionLimitFirstOf } from '../sessionLimitFirstOf';
import { useAutoTreeCap } from '../useAutoTreeCap';

type Params = {
  readonly session: Session;
  readonly treeId: AutoTreeId;
  readonly facts: AutoBudgetFacts;
  readonly isOpen: boolean;
};

type ApplyParams = {
  readonly usd: number | null;
};

export const LeadLimitForm = ({ session, treeId, facts, isOpen }: Params) => {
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
  const save = useAutoTreeCap({ sessionId, treeId });
  const capOf = (): number | null =>
    (useAppStore.getState().autoTreeViews[sessionId] ?? []).find((view) => view.tree.id === treeId)
      ?.budget?.capUsd ?? null;

  const apply = async ({ usd }: ApplyParams): Promise<string | null> => {
    const sessionFirst = sessionLimitFirstOf({ sessionCapUsd, usd });
    if (sessionFirst !== null) {
      return sessionFirst;
    }
    const previous = facts.capUsd;
    const failure = await save({ expectedCapUsd: previous, capUsd: usd });
    if (failure !== null) {
      return failure;
    }
    undoable({
      isSilent: true,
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
    isOpen,
    failureTitle: "Couldn't change the Lead limit",
    apply,
  });

  return (
    <>
      <LimitAmountForm label="Change limit" inputId={`auto-limit-${treeId}`} draft={draft} />
      {draft.error === null ? null : (
        <FieldError id={`auto-limit-${treeId}-error`} error={draft.error} />
      )}
      <p className="text-meta text-faint-foreground">{words.chain}</p>
    </>
  );
};
