import { cn } from '@goodboy/ui';
import type { MailFact } from '../../view/mailViewTypes';

type Props = {
  readonly fact: MailFact;
};

const STAGES = ['Ordered', 'Shipped', 'On its way', 'Delivered'] as const;

export const MailFactCard = ({ fact }: Props) => (
  <div className="flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-inset">
    <div className="flex min-w-0 flex-col">
      <span className="text-display tabular-nums text-foreground">{fact.big}</span>
      <span className="text-ui text-muted-foreground">{fact.small}</span>
    </div>
    {fact.step === null ? null : (
      <ol className="grid grid-cols-4 gap-1">
        {STAGES.map((stage, index) => {
          const isReached = index < (fact.step ?? 0);
          const isNow = index + 1 === fact.step;
          return (
            <li
              key={stage}
              aria-current={isNow ? 'step' : undefined}
              className="flex min-w-0 flex-col gap-tight"
            >
              <span className={cn('h-1 rounded-full', isReached ? 'bg-foreground' : 'bg-border')} />
              <span
                className={cn(
                  'truncate text-meta',
                  isNow ? 'text-foreground' : 'text-faint-foreground',
                )}
              >
                {stage}
              </span>
            </li>
          );
        })}
      </ol>
    )}
  </div>
);
