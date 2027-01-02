import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { FieldError, PageColumn, ScrollFade, SkeletonSwap, SkeletonText } from '@goodboy/ui';
import { useEffect, useId, useRef, useState } from 'react';
import type { MailActions } from '../../hooks/useMailActions';
import { useMailText } from '../../hooks/useMailText';
import { useSenderCheck } from '../../hooks/useSenderCheck';
import type { MailProjectRef } from '../../inbox/mailProjectsOf';
import { isAutomaticMail } from '../../rules/isAutomaticMail';
import { knownMailPeopleOf } from '../../view/knownMailPeopleOf';
import type { MailEntry } from '../../view/mailEntryTypes';
import { mailDomainOf } from '../../view/mailDomainOf';
import { mailOpenedOf } from '../../view/mailOpenedOf';
import { namesakeOf } from '../../view/namesakeOf';
import type { MailOpen } from '../mailOpenTypes';
import { MailAttachments } from './MailAttachments';
import { MailClosedPanel } from './MailClosedPanel';
import { MailDock } from './MailDock';
import { MailFactCard } from './MailFactCard';
import { MailFrom } from './MailFrom';
import { MailLockLine } from './MailLockLine';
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
  readonly onBack: () => void;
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
  onBack,
  takeAct,
  onOpen,
}: Props) => {
  const message = mailOpenedOf({ row: entry.row });
  const [shownId, setShownId] = useState<string | null>(null);
  const errorId = useId();
  const { read, shown, linkHosts, isReading, isJudged, hasUndrawn, error } = useMailText({
    message,
  });
  const check = useSenderCheck({
    message: message === null ? null : { ...message, linkHosts },
    messages,
  });
  const hasAsked = useRef(false);
  const isPrivate = entry.row.kind === 'private';
  const isImitation = entry.imitation !== null;
  const isTextShown = message !== null && shownId === message.id;
  const isClosed = (isPrivate || isImitation) && !isTextShown;
  const isOtherAddress =
    message !== null &&
    namesakeOf({ message, knownPeople: knownMailPeopleOf({ messages }) }) !== null;
  const isSignatureKnown =
    message !== null && message.isVerified && !isImitation && !isOtherAddress;
  const fact = entry.row.turn === 'yours' ? null : entry.fact;
  const hasSubject = fact === null;
  const hasNoText = isJudged && error === null && read.text.trim() === '';

  useEffect(() => {
    if (isCheckAsked && !isReading && !hasAsked.current) {
      hasAsked.current = true;
      void check.run();
    }
  }, [isCheckAsked, isReading, check]);

  if (message === null) {
    return null;
  }
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MailReaderBar entry={entry} actions={actions} onOpen={onOpen} onBack={onBack} />
      <ScrollFade className="min-h-0 flex-1" viewportClassName="pb-default">
        <PageColumn width="measure">
          <article className="flex w-full min-w-0 max-w-150 flex-col gap-default">
            <MailFrom
              entry={entry}
              isChecking={check.isRunning}
              isOtherAddress={isOtherAddress}
              signedBy={isSignatureKnown ? message.signedBy : null}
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
              <h2 dir="auto" className="min-w-0 break-words pt-default text-title text-foreground">
                {isPrivate && !isClosed
                  ? message.subject === ''
                    ? entry.subject
                    : message.subject
                  : entry.subject}
              </h2>
            ) : null}
            {entry.isLocked && !isClosed ? <MailLockLine /> : null}
            {fact === null || isClosed ? null : <MailFactCard fact={fact} />}
            {isClosed ? (
              <MailClosedPanel
                isPrivate={isPrivate}
                isUnsigned={entry.imitation?.reason === 'unsigned'}
                onShow={() => setShownId(message.id)}
              />
            ) : (
              <>
                <SkeletonSwap
                  gateKey={message.id}
                  isLoaded={!isReading}
                  skeleton={<SkeletonText lines={6} label="Reading this mail" />}
                >
                  {hasNoText ? (
                    <p className="text-prose text-muted-foreground">
                      {hasUndrawn ? "This mail can't be shown here" : 'This mail has no text'}
                    </p>
                  ) : (
                    <MailProse
                      read={read}
                      sender={{
                        domain: mailDomainOf({ address: message.from.address }),
                        isTrusted: isSignatureKnown,
                      }}
                      isAutomatic={isAutomaticMail({ mail: message })}
                      isLinkOff={isImitation}
                    />
                  )}
                </SkeletonSwap>
                <MailAttachments attachments={message.attachments} />
              </>
            )}
            <FieldError
              id={errorId}
              error={
                error === null || isClosed
                  ? null
                  : `Couldn't read the ${message.isTextCut ? 'whole' : 'formatted'} mail. ${error}`
              }
            />
          </article>
        </PageColumn>
      </ScrollFade>
      <PageColumn width="measure" className="flex shrink-0 flex-col pb-default empty:hidden">
        {!isJudged || shown === null ? null : (
          <MailDock
            workspaceId={workspaceId}
            entry={entry}
            message={shown}
            projects={projects}
            actions={actions}
            takeAct={takeAct}
          />
        )}
      </PageColumn>
    </div>
  );
};
