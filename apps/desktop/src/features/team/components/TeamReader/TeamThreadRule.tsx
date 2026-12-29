import { Button, cn } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly tone?: 'quiet' | 'new';
  readonly onOpen?: () => void;
};

export const TeamThreadRule = ({ label, tone = 'quiet', onOpen }: Props) => {
  const line = cn('h-px flex-1', tone === 'new' ? 'bg-info-edge' : 'bg-border-soft');
  return (
    <div className="flex min-w-0 items-center gap-tight">
      <span aria-hidden className={line} />
      {onOpen === undefined ? (
        <span className={cn('text-meta', tone === 'new' ? 'text-info' : 'text-faint-foreground')}>
          {label}
        </span>
      ) : (
        <Button variant="quiet" size="xs" onClick={onOpen}>
          {label}
        </Button>
      )}
      <span aria-hidden className={line} />
    </div>
  );
};
