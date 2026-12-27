import { Button, Notice } from '@goodboy/ui';
import { MAIL_MAC_COPY } from './mailMacCopy';
import { MailMacSettingsButton } from './MailMacSettingsButton';

type Props = {
  readonly reason: 'denied' | 'exposed';
  readonly emphasis: 'primary' | 'secondary';
  readonly isBusy: boolean;
  readonly onRetry: () => void;
};

export const MailMacBlocked = ({ reason, emphasis, isBusy, onRetry }: Props) => (
  <Notice
    tone="warning"
    placement="inline"
    role={reason === 'exposed' ? 'alert' : 'status'}
    title={reason === 'exposed' ? MAIL_MAC_COPY.exposedTitle : MAIL_MAC_COPY.denied}
    {...(reason === 'exposed' && { body: MAIL_MAC_COPY.exposedBody })}
    actions={
      <>
        <MailMacSettingsButton pane="automation" label="Open System Settings" emphasis={emphasis} />
        <Button size="sm" variant="quiet" isBusy={isBusy} busyLabel="Connecting" onClick={onRetry}>
          Retry
        </Button>
      </>
    }
  />
);
