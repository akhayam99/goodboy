import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { Button, SkeletonText } from '@goodboy/ui';
import { Suspense, useState } from 'react';
import { DockAsk } from '../../../../../shared/dock/DockAsk';
import { DockChat } from '../../../../../shared/dock/DockChat';
import { DockFrame } from '../../../../../shared/dock/DockFrame';
import { usePressed } from '../../../../../shared/hooks/usePressed';
import { NAMES } from '../../../../../shared/utils/names';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { MailActions } from '../../../hooks/useMailActions';
import { useMailDock } from '../../../hooks/useMailDock';
import { useMailOpenAsk } from '../../../hooks/useMailOpenAsk';
import type { MailProjectRef } from '../../../inbox/mailProjectsOf';
import { isAutomaticMail } from '../../../rules/isAutomaticMail';
import type { MailEntry } from '../../../view/mailEntryTypes';
import { mailLinkOf } from '../../../view/mailLinkOf';
import { dockJobOf } from './dockJobOf';
import { LazyMailDockTask } from './LazyMailDockTask';
import { MailDockActions } from './MailDockActions';
import { MailDockDraft } from './MailDockDraft';
import { MailDockSession } from './MailDockSession';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly entry: MailEntry;
  readonly message: MailMessage;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly actions: MailActions;
  readonly takeAct: () => boolean;
};

export const MailDock = ({ workspaceId, entry, message, projects, actions, takeAct }: Props) => {
  const dock = useMailDock({ workspaceId, entry, message, projects, actions, takeAct });
  const { imitation, row } = entry;
  const { pressedKey, press } = usePressed();
  const [isTaskOpen, setIsTaskOpen] = useState(false);
  const isAnswerShown = dock.draft !== null || dock.session !== null;
  const isAsking = !isAnswerShown && !isTaskOpen;
  useMailOpenAsk({ workspaceId, entry, dock, isFieldShown: isAsking });
  if (imitation?.reason === 'unsigned') {
    return (
      <DockFrame error={null}>
        <div className="flex min-w-0 items-center gap-tight">
          <span className="min-w-0 flex-1 text-ui text-foreground">
            Check with them another way before you act on it.
          </span>
          <Button
            variant="secondary"
            isBusy={pressedKey === 'done'}
            onClick={() => void press({ key: 'done', task: () => actions.done({ entry }) })}
          >
            Done
          </Button>
        </div>
      </DockFrame>
    );
  }
  if (imitation !== null) {
    return (
      <DockFrame error={null}>
        <div className="flex min-w-0 items-center gap-tight">
          <span className="min-w-0 flex-1 text-ui text-foreground">
            {`Do nothing with it. ${imitation.of} did not write this.`}
          </span>
          <Button
            isBusy={pressedKey === 'hide'}
            onClick={() =>
              void press({
                key: 'hide',
                task: () => actions.hideSender({ address: row.sender.address }),
              })
            }
          >
            Hide this sender
          </Button>
        </div>
      </DockFrame>
    );
  }
  if (row.kind === 'private' || entry.isLocked) {
    return null;
  }
  const link = mailLinkOf({ message });
  const job = dockJobOf({
    work: row.turn === 'yours' ? row.work : 'none',
    name: entry.title.split(' ')[0] ?? entry.title,
    freeLabel: dock.freeLabel,
  });
  return (
    <DockFrame error={dock.error}>
      <DockChat
        state={dock}
        label="Questions about this mail"
        readingLabel="Reading the mail"
        stopIntent={actionIntentOf({ verb: NAMES.stop })}
      />
      <MailDockDraft state={dock} />
      {dock.draft === null && dock.session !== null ? (
        <MailDockSession state={dock} form={dock.session} />
      ) : null}
      {isTaskOpen && link !== null ? (
        <div className={isAnswerShown ? 'hidden' : 'contents'}>
          <Suspense fallback={<SkeletonText lines={3} label="Opening the task" />}>
            <LazyMailDockTask
              workspaceId={workspaceId}
              mails={row.mails}
              message={message}
              link={link}
              onClose={() => setIsTaskOpen(false)}
            />
          </Suspense>
        </div>
      ) : null}
      {isAsking ? (
        <>
          <DockAsk
            state={dock}
            label="Ask about this mail"
            noReader="Connect Claude, Copilot or OpenCode to ask about a mail"
          />
          <MailDockActions
            state={dock}
            job={job}
            onTask={link === null ? null : () => setIsTaskOpen(true)}
            canReply={message.box === 'inbox' && !isAutomaticMail({ mail: message })}
          />
        </>
      ) : null}
    </DockFrame>
  );
};
