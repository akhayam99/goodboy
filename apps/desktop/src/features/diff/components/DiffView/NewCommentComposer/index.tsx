import { useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import type { CommentComposerBody } from '../../../../../shared/components/CommentComposer';
import { CommentComposer } from '../CommentComposer';

type Props = {
  readonly label: string;
  readonly submitLabel: string;
  readonly onSave: (params: CommentComposerBody) => Promise<void>;
  readonly onAskAgent?: (params: CommentComposerBody) => boolean;
  readonly onClose: () => void;
  readonly onAsked?: () => void;
};

export const NewCommentComposer = ({
  label,
  submitLabel,
  onSave,
  onAskAgent,
  onClose,
  onAsked,
}: Props) => {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const save = async ({ body }: CommentComposerBody): Promise<void> => {
    setIsSaving(true);
    setError(null);
    try {
      await onSave({ body });
    } catch (caught) {
      if (!isOpen.current) {
        void useAppStore.getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't save the comment",
          error: caught,
        });
        return;
      }
      setIsSaving(false);
      setError(`Couldn't save the comment. ${formatError(caught)}`);
      return;
    }
    if (isOpen.current) {
      onClose();
    }
  };

  return (
    <CommentComposer
      label={label}
      submitLabel={submitLabel}
      isBusy={isSaving}
      error={error}
      onSubmit={(params) => void save(params)}
      onCancel={onClose}
      onAskAgent={
        onAskAgent === undefined
          ? undefined
          : (params) => {
              if (onAskAgent(params)) {
                onAsked?.();
              }
            }
      }
    />
  );
};
