import { useState } from 'react';
import { formatError, Input } from '@goodboy/ui';
import type { ProviderName, WorkspaceId } from '@goodboy/types';
import { useLimitAmountDraft } from '../../../shared/hooks/useLimitAmountDraft';
import { providerLabel } from '../providerLabel';

type SaveParams = {
  readonly usd: number;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly provider: ProviderName;
  readonly limitUsd: number | null;
  readonly onSave: (params: SaveParams) => Promise<void>;
  readonly onRemove: () => Promise<void>;
};

type ApplyParams = {
  readonly usd: number | null;
};

export const ProviderLimitRow = ({ workspaceId, provider, limitUsd, onSave, onRemove }: Props) => {
  const [isEditing, setIsEditing] = useState(false);
  const label = providerLabel({ provider });
  const apply = async ({ usd }: ApplyParams): Promise<string | null> => {
    try {
      if (usd === null) {
        await onRemove();
        return null;
      }
      await onSave({ usd });
      return null;
    } catch (error) {
      return `Couldn't change it. ${formatError(error)}`;
    }
  };
  const draft = useLimitAmountDraft({
    reportTo: { workspaceId },
    currentUsd: limitUsd,
    isOpen: isEditing,
    failureTitle: `Couldn't change the monthly limit for ${label}`,
    apply,
  });
  const stored = limitUsd === null ? '' : String(limitUsd);
  return (
    <form
      aria-label={`Monthly limit for ${label}`}
      onSubmit={(event) => draft.submit({ event })}
      className="flex items-center justify-between gap-default"
    >
      <span className="text-body">{label}</span>
      <span className="flex items-center gap-1">
        <span aria-hidden className="text-meta text-faint-foreground">
          $
        </span>
        <Input
          type="text"
          inputMode="decimal"
          aria-label={`Monthly limit in dollars for ${label}`}
          placeholder="None"
          value={isEditing ? draft.amount : stored}
          aria-invalid={draft.isInvalid}
          disabled={draft.isBusy}
          onFocus={() => setIsEditing(true)}
          onBlur={() => setIsEditing(false)}
          onChange={(event) => draft.setAmount({ amount: event.target.value })}
          className="w-20"
        />
        {draft.error === null ? null : (
          <span role="alert" className="text-meta text-danger">
            {draft.error}
          </span>
        )}
      </span>
    </form>
  );
};
