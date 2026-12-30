import { StatusDot, cn } from '@goodboy/ui';

type Props = {
  readonly isUnread: boolean;
  readonly isAtEdge?: boolean;
};

export const MailUnreadDot = ({ isUnread, isAtEdge = false }: Props) =>
  isUnread ? (
    <span className={cn('absolute inset-y-0 flex items-center', isAtEdge ? 'left-0' : 'left-1')}>
      <StatusDot tone="primary" size="sm" ariaLabel="Not opened yet" />
    </span>
  ) : null;
