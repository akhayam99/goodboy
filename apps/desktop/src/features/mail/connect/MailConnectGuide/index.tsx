import type { WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { useEffect, useRef } from 'react';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ConnectFrame } from '../../../connect/ConnectFrame';
import { openLink } from '../../../open/openLink';
import { useMailConnect } from '../../hooks/useMailConnect';
import type { MailMacWay } from '../../hooks/useMailMacWay';
import { MailboxChoice } from '../MailboxChoice';
import { MAILBOXES } from '../mailboxes';
import { MailMacConnect } from '../MailMacConnect';
import { addressStepOf } from './addressStepOf';
import { makeStepOf } from './makeStepOf';
import { passwordStepOf } from './passwordStepOf';
import { serverStepOf } from './serverStepOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly way: MailMacWay;
  readonly isFlat?: boolean;
  readonly onConnected?: () => void;
};

const OPEN_STEP = '[aria-current="step"]';

export const MailConnectGuide = ({ workspaceId, way, isFlat = false, onConnected }: Props) => {
  const connect = useMailConnect({
    workspaceId,
    ...(onConnected === undefined ? {} : { onConnected }),
  });
  const { draft, isTrying } = connect;
  const { mailbox, step } = draft;
  const guide = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const Icon = CONCEPT_ICONS.mail;
  const access = way === 'reading' || way === 'unread' || way === 'unsupported' ? null : way;

  useEffect(() => {
    if (mailbox === null) {
      if (wasOpen.current) {
        guide.current?.querySelector('button')?.focus();
      }
      return;
    }
    wasOpen.current = true;
    const open = guide.current?.querySelector(OPEN_STEP);
    const target = open?.querySelector('input') ?? open?.querySelector('[data-step-body] button');
    if (target instanceof HTMLElement) {
      target.focus();
    }
  }, [mailbox, step]);

  if (mailbox === null) {
    return (
      <div ref={guide} className="flex min-w-0 flex-col">
        <MailboxChoice
          isBesideMac={access !== null}
          onPick={({ mailbox: next }) => connect.pick({ mailbox: next })}
        />
      </div>
    );
  }

  const known = mailbox === 'other' ? null : MAILBOXES[mailbox];
  const mac =
    access === null ? null : (
      <MailMacConnect
        key={workspaceId}
        workspaceId={workspaceId}
        access={access}
        emphasis="secondary"
      />
    );
  const openPage = (): void => {
    if (known === null) {
      return;
    }
    openLink({ url: known.page.url, sessionId: null, place: 'outside' });
    connect.goTo({ step: 'password' });
  };

  return (
    <div ref={guide} className="flex min-w-0 flex-col">
      <ConnectFrame
        label={known?.name ?? 'Mailbox'}
        glyph={<Icon size={ICON_SIZE.control} aria-hidden />}
        isFlat={isFlat}
        headAction={
          isTrying ? null : (
            <Button size="xs" variant="quiet" onClick={() => connect.pick({ mailbox: null })}>
              Change mailbox
            </Button>
          )
        }
        steps={[
          addressStepOf({ connect, known, mac }),
          known === null
            ? serverStepOf({ connect, mac })
            : makeStepOf({ connect, known, mac, onOpen: openPage }),
          passwordStepOf({ connect, known, mac }),
        ]}
      />
    </div>
  );
};
