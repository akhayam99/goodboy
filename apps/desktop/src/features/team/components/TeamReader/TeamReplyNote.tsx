import { cn } from '@goodboy/ui';

type Props = {
  readonly note: string | null;
};

export const TeamReplyNote = ({ note }: Props) => (
  <span
    role="status"
    className={cn(
      'min-w-0 flex-1 px-1 text-meta text-muted-foreground',
      note !== null && 'basis-full',
    )}
  >
    {note}
  </span>
);
