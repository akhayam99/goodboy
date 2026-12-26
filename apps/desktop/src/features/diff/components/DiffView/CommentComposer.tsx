import { useState, type ComponentProps } from 'react';
import {
  CommentComposer as SharedCommentComposer,
  type CommentComposerBody,
} from '../../../../shared/components/CommentComposer';

type Shared = ComponentProps<typeof SharedCommentComposer>;

type Props = {
  readonly label: string;
  readonly submitLabel: string;
  readonly initialBody?: string;
  readonly hasPreview?: boolean;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly now?: Shared['now'];
  readonly onText?: (text: string) => void;
  readonly onSubmit: (params: CommentComposerBody) => void;
  readonly onCancel: () => void;
  readonly onEscape?: () => void;
  readonly isBusy?: boolean;
  readonly error?: string | null;
};

const FRAME = 'rounded-lg bg-subtle p-default ring-1 ring-border';

export const CommentComposer = ({
  label,
  submitLabel,
  initialBody = '',
  hasPreview = false,
  placeholder,
  hint,
  now,
  onText,
  onSubmit,
  onCancel,
  onEscape,
  isBusy = false,
  error = null,
}: Props) => {
  const [body, setBody] = useState(initialBody);
  return (
    <SharedCommentComposer
      label={label}
      submitLabel={submitLabel}
      value={body}
      onChange={(text) => {
        setBody(text);
        onText?.(text);
      }}
      onSubmit={onSubmit}
      onCancel={onCancel}
      isBusy={isBusy}
      error={error}
      hasPreview={hasPreview}
      className={FRAME}
      {...(placeholder !== undefined && { placeholder })}
      {...(hint !== undefined && { hint })}
      {...(now !== undefined && { now })}
      {...(onEscape !== undefined && { onEscape })}
    />
  );
};
