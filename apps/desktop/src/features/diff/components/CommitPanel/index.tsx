import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { MountId, SessionId } from '@goodboy/types';
import { Button, EmptyLine, FormActions, Textarea, useEscapeLayer } from '@goodboy/ui';
import { isSubmitChord } from '../../../../shared/keyboard/isSubmitChord';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { busyLineOf } from '../../../../store/slices/folder-writes/folderBusyError';
import { StopWriterButton } from '../../../../shared/components/StopWriterButton';
import { useCommitPanel } from '../../hooks/useCommitPanel';
import { CommitFileList } from './CommitFileList';
import { CommitRefusal } from './CommitRefusal';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly worktreePath: string;
};

type KeyParams = {
  readonly event: KeyboardEvent;
};

export const CommitPanel = ({ sessionId, mountId, worktreePath }: Props) => {
  const closeCommitPanel = useAppStore((s) => s.closeCommitPanel);
  useEscapeLayer(closeCommitPanel, true);
  const panel = useCommitPanel({ sessionId, mountId, worktreePath });
  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const { branch, rows, isReading, writer, refusal } = panel;
  const problem = writer === null ? panel.problem : busyLineOf({ writer });
  const isLoaded = !isReading;

  useEffect(() => {
    const field = messageRef.current;
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [isReading]);

  const onKeyDown = ({ event }: KeyParams): void => {
    if (isSubmitChord(event)) {
      event.preventDefault();
      panel.commit();
    }
  };

  return (
    <section
      aria-label="Commit"
      data-commit-panel=""
      onKeyDown={(event) => onKeyDown({ event })}
      className="flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-default"
    >
      {isLoaded && rows.length === 0 ? (
        <EmptyLine>Everything is committed.</EmptyLine>
      ) : (
        <>
          {isLoaded ? (
            <CommitFileList panel={panel} />
          ) : (
            <p className="text-meta text-muted-foreground">Reading the files</p>
          )}
          <Textarea
            ref={messageRef}
            value={panel.message}
            onChange={(event) => panel.setMessage({ text: event.target.value })}
            aria-label="Commit message"
            placeholder="Commit message"
            autoGrow
            minRows={1}
            maxRows={6}
          />
        </>
      )}
      {refusal === null ? null : (
        <CommitRefusal sessionId={sessionId} mountId={mountId} output={refusal} />
      )}
      <FormActions
        leading={
          branch === null ? null : (
            <span className="min-w-0 truncate text-meta text-muted-foreground">{`On ${branch}`}</span>
          )
        }
        error={problem}
      >
        {writer === null ? null : (
          <StopWriterButton writer={writer} onStopped={panel.forgetWriter} />
        )}
        <Button variant="ghost" onClick={closeCommitPanel}>
          Cancel
        </Button>
        <Button isBusy={panel.isCommitting} disabled={!panel.canCommit} onClick={panel.commit}>
          {refusal === null ? 'Commit' : NAMES.retry}
        </Button>
      </FormActions>
    </section>
  );
};
