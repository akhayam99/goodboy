import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import { isReportedError } from '../../../../store/slices/notifications/reportedError';
import { CommentComposer } from './CommentComposer';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly hasPreview: boolean;
  readonly onEdit: NonNullable<DiffComments['onEdit']>;
  readonly onDone: () => void;
};

export const ThreadEditComposer = ({ thread, hasPreview, onEdit, onDone }: Props) => {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <CommentComposer
      label="Edit comment"
      submitLabel="Save"
      initialBody={thread.body}
      hasPreview={hasPreview}
      isBusy={isSaving}
      error={error}
      onSubmit={({ body }) => {
        setIsSaving(true);
        setError(null);
        void Promise.resolve(onEdit(thread.id, body))
          .then(onDone)
          .catch((caught: unknown) => {
            if (!isReportedError(caught)) {
              setError(formatError(caught));
            }
          })
          .finally(() => setIsSaving(false));
      }}
      onCancel={() => {
        setError(null);
        onDone();
      }}
    />
  );
};
