import { StatusDot } from '@goodboy/ui';

type Props = {
  readonly isUnread: boolean;
};

export const MailUnreadDot = ({ isUnread }: Props) =>
  isUnread ? (
    <span className="absolute inset-y-0 left-0.5 flex items-center">
      <StatusDot tone="primary" size="sm" ariaLabel="Not opened yet" />
    </span>
  ) : null;
