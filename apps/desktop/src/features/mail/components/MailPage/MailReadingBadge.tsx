import { countNoun } from '../../../../shared/utils/countNoun';

type Props = {
  readonly count: number;
};

export const MailReadingBadge = ({ count }: Props) => (
  <span className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground">
    <span role="status" className="min-w-0 truncate">
      Reading the last 30 days
    </span>
    <span className="min-w-0 truncate tabular-nums">
      {`${countNoun({ count, one: 'mail', many: 'mails' })} so far`}
    </span>
  </span>
);
