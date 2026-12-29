import { countNoun } from '../../../../shared/utils/countNoun';
import type { MailInboxRead } from '../../hooks/useMailInbox';

type Props = {
  readonly read: Pick<MailInboxRead, 'missed' | 'isStopped' | 'isCut'>;
};

export const MailMissing = ({ read }: Props) => (
  <>
    {read.missed > 0 ? (
      <p role="status" className="text-meta text-muted-foreground">
        {`${countNoun({ count: read.missed, one: 'mail', many: 'mails' })} not here yet. The next read asks again.`}
      </p>
    ) : null}
    {read.isStopped ? (
      <p role="status" className="text-meta text-muted-foreground">
        Some mail isn't here yet. The next read asks again.
      </p>
    ) : null}
    {read.isCut ? (
      <p className="text-meta text-muted-foreground">Older mail of the last 30 days isn't shown</p>
    ) : null}
  </>
);
