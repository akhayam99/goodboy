import { cn } from '@goodboy/ui';

type Props = {
  readonly step: number;
};

const STEPS = [1, 2, 3, 4] as const;

export const MailTrack = ({ step }: Props) => (
  <span role="img" aria-label={`Parcel step ${step} of 4`} className="flex gap-1">
    {STEPS.map((entry) => (
      <span
        key={entry}
        className={cn('h-1 flex-1 rounded-full', entry <= step ? 'bg-foreground' : 'bg-border')}
      />
    ))}
  </span>
);
