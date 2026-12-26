import type { MailMacState, WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import type { ReactNode } from 'react';
import { useMailMacConnect } from '../hooks/useMailMacConnect';
import { MAIL_MAC_COPY } from './mailMacCopy';
import { MailMacSettingsButton } from './MailMacSettingsButton';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly access: MailMacState;
  readonly emphasis: 'primary' | 'secondary';
  readonly hasHint?: boolean;
  readonly beside?: ReactNode;
};

export const MailMacConnect = ({
  workspaceId,
  access,
  emphasis,
  hasHint = false,
  beside,
}: Props) => {
  const { phase, connect } = useMailMacConnect({ workspaceId, isRefused: access === 'denied' });
  const isWaiting = phase.kind === 'waiting';
  const isButtonShown = isWaiting || phase.kind === 'idle' || phase.kind === 'all-connected';
  const line = {
    idle: hasHint ? [MAIL_MAC_COPY.asks, MAIL_MAC_COPY.does] : [],
    waiting: access === 'ready' ? [] : [MAIL_MAC_COPY.waiting],
    'all-connected': [MAIL_MAC_COPY.allConnected],
    none: [],
    denied: [],
    failed: [],
  }[phase.kind];

  return (
    <div className="flex min-w-0 flex-col gap-default">
      {phase.kind === 'none' ? (
        <Notice
          tone="info"
          placement="inline"
          role="status"
          title={MAIL_MAC_COPY.noneTitle}
          body={
            <span className="flex flex-col">
              <span>{MAIL_MAC_COPY.noneTurnOn}</span>
              <span>{MAIL_MAC_COPY.noneGoesOn}</span>
            </span>
          }
          actions={
            <MailMacSettingsButton
              pane="accounts"
              label="Open Internet Accounts"
              emphasis={emphasis}
            />
          }
        />
      ) : null}
      {phase.kind === 'denied' ? (
        <Notice
          tone="warning"
          placement="inline"
          role="status"
          title={MAIL_MAC_COPY.denied}
          actions={
            <>
              <MailMacSettingsButton
                pane="automation"
                label="Open System Settings"
                emphasis={emphasis}
              />
              <Button
                size="sm"
                variant="quiet"
                isBusy={isWaiting}
                busyLabel="Connecting"
                onClick={() => void connect()}
              >
                Retry
              </Button>
            </>
          }
        />
      ) : null}
      {phase.kind === 'failed' ? (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title={phase.message}
          actions={
            <Button
              size="sm"
              variant={emphasis}
              isBusy={isWaiting}
              busyLabel="Connecting"
              onClick={() => void connect()}
            >
              Retry
            </Button>
          }
        />
      ) : null}
      {isButtonShown || beside != null ? (
        <div className="flex min-w-0 flex-wrap items-center gap-default">
          {isButtonShown ? (
            <Button
              variant={emphasis}
              isBusy={isWaiting}
              busyLabel="Connecting"
              onClick={() => void connect()}
            >
              {MAIL_MAC_COPY.use}
            </Button>
          ) : null}
          {beside}
        </div>
      ) : null}
      {line.length === 0 ? null : (
        <div role="status" className="flex flex-col">
          {line.map((text) => (
            <p key={text} className="text-meta text-faint-foreground">
              {text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};
