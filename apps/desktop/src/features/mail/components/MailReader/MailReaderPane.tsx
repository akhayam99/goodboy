import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { FieldError, PageColumn, ScrollFade } from '@goodboy/ui';
import { useEffect, useId, useRef, useState } from 'react';
import type { MailActions } from '../../hooks/useMailActions';
import { useMailText } from '../../hooks/useMailText';
import { useSenderCheck } from '../../hooks/useSenderCheck';
import type { MailProjectRef } from '../../inbox/mailProjectsOf';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';
import { MailAttachments } from './MailAttachments';
import { MailClosedPanel } from './MailClosedPanel';
import { MailDock } from './MailDock';
import { MailFactCard } from './MailFactCard';
import { MailFrom } from './MailFrom';
import { MailProse } from './MailProse';
import { MailReaderBar } from './MailReaderBar';
import { MailSenderPanel } from './MailSenderPanel';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly entry: MailEntry;
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly isCheckAsked: boolean;
  readonly actions: MailActions;
  readonly takeAct: () => boolean;
  readonly onOpen: MailOpen;
};

export const MailReaderPane = ({
  workspaceId,
  entry,
  messages,
  projects,
  isCheckAsked,
  actions,
  takeAct,
  onOpen,
}: Props) => {
  const message =
    entry.row.mails.filter((mail) => mail.box === 'inbox').at(-1) ?? entry.row.mails.at(-1) ?? null;
  const [isTextShown, setIsTextShown] = useState(false);
  const errorId = useId();
  const { text, error } = useMailText({ message });
  const check = useSenderCheck({ message, messages });
  const hasAsked = useRef(false);
  const isPrivate = entry.row.kind === 'private';
  const isImitation = entry.imitation !== null;
  const isClosed = isPrivate || (isImitation && !isTextShown);
  const fact = entry.row.turn === 'yours' ? null : entry.fact;
  const hasSubject = fact === null;

  useEffect(() => {
    if (isCheckAsked && !hasAsked.current) {
      hasAsked.current = true;
      void check.run();
    }
  }, [isCheckAsked, check]);

  if (message === null) {
    return null;
  }
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MailReaderBar entry={entry} actions={actions} onOpen={onOpen} />
      <ScrollFade className="min-h-0 flex-1" viewportClassName="pb-default">
        <PageColumn width="measure">
          <article className="flex w-full min-w-0 max-w-150 flex-col gap-default">
            <MailFrom
              entry={entry}
              isChecking={check.isRunning}
              onCheck={() => (check.report === null ? void check.run() : check.close())}
            />
            {check.report === null ? null : (
              <MailSenderPanel
                report={check.report}
                shownRows={check.shownRows}
                onClose={check.close}
              />
            )}
            {hasSubject ? (
              <h2 className="min-w-0 break-words pt-default text-title text-foreground">
                {entry.subject}
              </h2>
            ) : null}
            {fact === null || isClosed ? null : <MailFactCard fact={fact} />}
            {isClosed ? (
              <MailClosedPanel
                isPrivate={isPrivate}
                {...(!isPrivate && { onShow: () => setIsTextShown(true) })}
              />
            ) : (
              <>
                <MailProse text={text} isLinkOff={isImitation} />
                <MailAttachments attachments={message.attachments} />
              </>
            )}
            <FieldError
              id={errorId}
              error={error === null || isClosed ? null : `Couldn't read the whole mail. ${error}`}
            />
          </article>
        </PageColumn>
      </ScrollFade>
      <PageColumn width="measure" className="flex shrink-0 flex-col pb-default empty:hidden">
        <MailDock
          workspaceId={workspaceId}
          entry={entry}
          message={message}
          projects={projects}
          actions={actions}
          takeAct={takeAct}
        />
      </PageColumn>
    </div>
  );
};
