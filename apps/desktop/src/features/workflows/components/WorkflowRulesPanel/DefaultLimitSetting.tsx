import { useState } from 'react';
import { Input, formatError } from '@goodboy/ui';
import type { WorkflowRules, WorkspaceId } from '@goodboy/types';
import { SettingRow } from '../../../settings/settingRow';
import { useLimitAmountDraft } from '../../../../shared/hooks/useLimitAmountDraft';
import { NAMES } from '../../../../shared/utils/names';

type PatchRules = (next: Partial<WorkflowRules>) => Promise<void>;

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly rules: WorkflowRules;
  readonly patch: PatchRules;
};

type ApplyParams = {
  readonly usd: number | null;
};

const LABEL = NAMES.spendCap;
const HELP = 'A new run pauses at this amount.';

export const DefaultLimitSetting = ({ workspaceId, rules, patch }: Props) => {
  const [isEditing, setIsEditing] = useState(false);
  const apply = async ({ usd }: ApplyParams): Promise<string | null> => {
    try {
      await patch({ spendLimitUsd: usd });
      return null;
    } catch (error) {
      return `Couldn't change it. ${formatError(error)}`;
    }
  };
  const draft = useLimitAmountDraft({
    reportTo: { workspaceId },
    currentUsd: rules.spendLimitUsd,
    isOpen: isEditing,
    failureTitle: "Couldn't change the limit for new runs",
    apply,
  });
  const { error } = draft;
  const stored = rules.spendLimitUsd === null ? '' : String(rules.spendLimitUsd);
  return (
    <SettingRow
      label={LABEL}
      rowKey="spend-limit"
      help={
        <>
          {HELP}
          {error === null ? null : (
            <span role="alert" className="text-danger">
              {' '}
              {error}
            </span>
          )}
        </>
      }
    >
      <div className="flex items-center gap-tight">
        <form
          aria-label="Limit for new runs"
          onSubmit={(event) => draft.submit({ event })}
          className="flex items-center gap-1"
        >
          <span aria-hidden className="text-meta text-faint-foreground">
            $
          </span>
          <Input
            type="text"
            inputMode="decimal"
            aria-label="Limit in dollars"
            placeholder="None"
            value={isEditing ? draft.amount : stored}
            aria-invalid={draft.isInvalid}
            disabled={draft.isBusy}
            onFocus={() => setIsEditing(true)}
            onBlur={() => setIsEditing(false)}
            onChange={(event) => draft.setAmount({ amount: event.target.value })}
            className="w-20"
          />
        </form>
      </div>
    </SettingRow>
  );
};
