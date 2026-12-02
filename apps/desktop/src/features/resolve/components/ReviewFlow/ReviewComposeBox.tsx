import { SectionHeader } from '@goodboy/ui';
import { CommentComposer } from '../../../../shared/components/CommentComposer';
import { REVIEW_FLOW_LABEL } from '../../reviewFlowCopy';

type Props = {
  readonly label: string;
  readonly placeholder: string;
  readonly submitLabel: string;
  readonly value: string;
  readonly isEmptyAllowed: boolean;
  readonly isBusy: boolean;
  readonly error: string | null;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
};

export const ReviewComposeBox = ({
  label,
  placeholder,
  submitLabel,
  value,
  isEmptyAllowed,
  isBusy,
  error,
  onChange,
  onSubmit,
  onCancel,
}: Props) => (
  <div className="flex min-w-0 flex-col gap-2">
    <SectionHeader label={label} headingLevel={2} />
    <CommentComposer
      label={label}
      placeholder={placeholder}
      submitLabel={submitLabel}
      cancelLabel={REVIEW_FLOW_LABEL.cancel}
      value={value}
      onChange={onChange}
      onSubmit={onSubmit}
      onCancel={onCancel}
      isEmptyAllowed={isEmptyAllowed}
      isBusy={isBusy}
      error={error}
    />
  </div>
);
