import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { MountId, SessionId } from '@goodboy/types';
import { Button, FormActions, Textarea } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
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
  const panel = useCommitPanel({ sessionId, mountId, worktreePath });
  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const { branch, rows, isReading, writer, refusal } = panel;
  const problem = writer === null ? panel.problem : `${writer} writes here. Wait or stop it.`;
  const isEmpty = !isReading && rows.length === 0;

  useEffect(() => {
    messageRef.current?.focus();
  }, [isReading]);

  const onKeyDown = ({ event }: KeyParams): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeCommitPanel();
      return;
    }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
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
      {isEmpty ? (
        <p className="text-meta text-muted-foreground">Everything is committed.</p>
      ) : (
        <>
          {isReading ? (
            <p className="text-meta text-muted-foreground">Reading the files</p>
          ) : (
            <CommitFileList panel={panel} />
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
