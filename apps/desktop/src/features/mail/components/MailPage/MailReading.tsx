import { SkeletonRows } from '@goodboy/ui';

type Props = {
  readonly line: string;
};

const TITLE = 'Reading your mail';

export const MailReading = ({ line }: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    <div className="flex min-w-0 flex-col gap-1">
      <h2 className="text-heading text-foreground">{TITLE}</h2>
      <p className="text-prose break-words text-muted-foreground">{line}</p>
    </div>
    <SkeletonRows label={TITLE} count={6} className="rounded-lg bg-subtle p-tight" />
  </div>
);
