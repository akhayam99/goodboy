import { PromptField } from '../../../../shared/components/PromptField';
import { OUTCOME_ACTION } from '../../commentOutcomeCopy';

type Props = {
  readonly value: string;
  readonly isDisabled?: boolean;
  readonly onChange: (value: string) => void;
};

export const ReplyDraftField = ({ value, isDisabled = false, onChange }: Props) => (
  <PromptField
    kind="document"
    label={OUTCOME_ACTION.reply}
    value={value}
    minRows={2}
    maxRows={6}
    disabled={isDisabled}
    onChange={onChange}
  />
);
