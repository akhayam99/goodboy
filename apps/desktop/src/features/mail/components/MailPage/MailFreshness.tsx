import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { MailInboxRead } from '../../hooks/useMailInbox';
import { mailReadingLineOf } from '../../view/mailReadingLineOf';
import { MailReadingBadge } from './MailReadingBadge';

type Props = {
  readonly read: MailInboxRead;
};

export const MailFreshness = ({ read }: Props) => {
  if (read.isSlow || (read.isReading && read.isBusy)) {
    return (
      <span role="status" className="min-w-0 truncate text-meta text-muted-foreground">
        {mailReadingLineOf({
          addresses: read.shownAddresses,
          isWaking: read.isWaking,
          isBusy: true,
          waitMs: read.waitMs,
        })}
      </span>
    );
  }
  if (read.isReading) {
    return <MailReadingBadge count={read.messages.length} />;
  }
  if (read.hasFailed || read.listedAt === null) {
    return null;
  }
  return (
    <span className="min-w-0 truncate text-meta text-muted-foreground">
      {`Updated ${formatAge({ from: read.listedAt, now: read.now })}`}
    </span>
  );
};
