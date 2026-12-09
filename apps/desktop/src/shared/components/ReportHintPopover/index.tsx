import { useState, type ReactNode } from 'react';
import { ConfirmPopover, ICON_SIZE } from '@goodboy/ui';
import { hintWithChip } from '../../utils/hintWithChip';
import { REPORT_HINT_CHIPS, REPORT_HINT_LIMIT } from '../../utils/REPORT_HINT_CHIPS';
import { CONCEPT_ICONS } from '../conceptIcons';
import { HintChips } from '../HintChips';
import { PromptField } from '../PromptField';

type TriggerParams = {
  readonly isArmed: boolean;
  readonly arm: () => void;
};

type ConfirmParams = {
  readonly hint: string;
};

type Props = {
  readonly title: string;
  readonly confirmLabel: string;
  readonly trigger: (params: TriggerParams) => ReactNode;
  readonly onConfirm: (params: ConfirmParams) => void | Promise<void>;
  readonly disclosure?: string;
  readonly isOpen?: boolean;
  readonly onCancel?: () => void;
};

export const ReportHintPopover = ({
  title,
  confirmLabel,
  trigger,
  onConfirm,
  disclosure,
  isOpen,
  onCancel,
}: Props) => {
  const [hint, setHint] = useState('');

  return (
    <ConfirmPopover
      role="primary"
      icon={<CONCEPT_ICONS.report size={ICON_SIZE.row} aria-hidden />}
      title={title}
      description="Say what the report should do, or leave it empty."
      confirmLabel={confirmLabel}
      width="w-96"
      trigger={trigger}
      isOpen={isOpen}
      onCancel={onCancel}
      note={
        <div className="flex min-w-0 flex-col gap-tight">
          {disclosure === undefined ? null : (
            <p className="text-meta text-muted-foreground">{disclosure}</p>
          )}
          <PromptField
            kind="document"
            label="Hint"
            variant="bare"
            value={hint}
            maxLength={REPORT_HINT_LIMIT}
            placeholder="For example: keep it to the decisions"
            minRows={2}
            maxRows={6}
            onChange={setHint}
          />
          <HintChips
            chips={REPORT_HINT_CHIPS}
            onPick={(chip) =>
              setHint((was) => hintWithChip({ hint: was, chip }).slice(0, REPORT_HINT_LIMIT))
            }
          />
        </div>
      }
      onConfirm={async () => {
        const sent = hint.trim();
        setHint('');
        await onConfirm({ hint: sent });
      }}
    />
  );
};
