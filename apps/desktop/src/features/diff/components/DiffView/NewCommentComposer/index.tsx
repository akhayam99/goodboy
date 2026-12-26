import { useContext, useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { DiffCommentAnchor } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import type { CommentComposerBody } from '../../../../../shared/components/CommentComposer';
import { anchorEnd } from '../../../hooks/useFileThreads';
import { rangeLabelOf } from '../../../lib/rangeLabelOf';
import { LineDraftsContext } from '../../../lineDraftsContext';
import { CommentComposer } from '../CommentComposer';
import type { DiffComments } from '../types';

type Props = {
  readonly comments: DiffComments;
  readonly filePath: string;
  readonly anchor: DiffCommentAnchor | null;
  readonly onClose: () => void;
};

type SendParams = {
  readonly send: DiffComments['onSubmit'];
  readonly body: string;
};

const FIX_NOW = 'Fix now';
const AGENT_HINT = 'An agent changes the code, or answers you here.';
const PLACEHOLDER = 'What should change here? Or ask a question';

export const NewCommentComposer = ({ comments, filePath, anchor, onClose }: Props) => {
  const { onSubmit, onFixNow, fileComposer } = comments;
  const isOnFile = anchor === null;
  const label = isOnFile
    ? (fileComposer?.label ?? `${comments.composerLabel} on this file`)
    : `${comments.composerLabel} on ${rangeLabelOf({ anchor })}`;
  const submitLabel = isOnFile
    ? (fileComposer?.submitLabel ?? comments.submitLabel)
    : comments.submitLabel;
  const draftKey = `${filePath}:${isOnFile ? 'file' : `${anchor.side}:${anchorEnd({ anchor })}`}`;
  const drafts = useContext(LineDraftsContext);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const save = async ({ send, body }: SendParams): Promise<void> => {
    setIsSaving(true);
    setError(null);
    try {
      await send(filePath, anchor, body);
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
    drafts?.delete(draftKey);
    if (isOpen.current) {
      onClose();
    }
  };

  return (
    <CommentComposer
      label={label}
      submitLabel={submitLabel}
      initialBody={drafts?.get(draftKey) ?? ''}
      hasPreview={comments.hasPreview === true}
      isBusy={isSaving}
      error={error}
      onText={(text) => drafts?.set(draftKey, text)}
      onSubmit={({ body }) => void save({ send: onSubmit, body })}
      onCancel={() => {
        drafts?.delete(draftKey);
        onClose();
      }}
      onEscape={onClose}
      {...(onFixNow !== undefined && {
        hint: AGENT_HINT,
        placeholder: PLACEHOLDER,
        now: {
          label: FIX_NOW,
          onSend: ({ body }: CommentComposerBody) => save({ send: onFixNow, body }),
        },
      })}
    />
  );
};
