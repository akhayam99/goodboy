import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { usePressed } from '../../../../../shared/hooks/usePressed';
import type { MailActions } from '../../../hooks/useMailActions';
import { useMailDock } from '../../../hooks/useMailDock';
import type { MailProjectRef } from '../../../inbox/mailProjectsOf';
import { isAutomaticMail } from '../../../rules/isAutomaticMail';
import type { MailEntry } from '../../../view/mailEntryTypes';
import { dockJobOf } from './dockJobOf';
import { MailDockActions } from './MailDockActions';
import { MailDockAsk } from './MailDockAsk';
import { MailDockChat } from './MailDockChat';
import { MailDockDraft } from './MailDockDraft';
import { MailDockFrame } from './MailDockFrame';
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
  if (imitation?.reason === 'unsigned') {
    return (
      <MailDockFrame error={null}>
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
      </MailDockFrame>
    );
  }
  if (imitation !== null) {
    return (
      <MailDockFrame error={null}>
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
      </MailDockFrame>
    );
  }
  if (row.kind === 'private' || entry.isLocked) {
    return null;
  }
  const isAsking = dock.draft === null && dock.session === null;
  const job = dockJobOf({
    work: row.turn === 'yours' ? row.work : 'none',
    name: entry.title.split(' ')[0] ?? entry.title,
    freeLabel: dock.freeLabel,
  });
  return (
    <MailDockFrame error={dock.error}>
      <MailDockChat state={dock} />
      <MailDockDraft state={dock} />
      {dock.draft === null && dock.session !== null ? (
        <MailDockSession state={dock} form={dock.session} />
      ) : null}
      {isAsking ? (
        <>
          <MailDockAsk state={dock} />
          <MailDockActions
            state={dock}
            job={job}
            canReply={message.box === 'inbox' && !isAutomaticMail({ mail: message })}
          />
        </>
      ) : null}
    </MailDockFrame>
  );
};
