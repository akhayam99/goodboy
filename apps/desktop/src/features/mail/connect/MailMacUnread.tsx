import { Button, Notice } from '@goodboy/ui';
import { MAIL_MAC_COPY } from './mailMacCopy';

type Props = {
  readonly onRetry: () => void;
};

export const MailMacUnread = ({ onRetry }: Props) => (
  <Notice
    tone="danger"
    placement="inline"
    role="alert"
    title={MAIL_MAC_COPY.unread}
    actions={
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    }
  />
);
