import { cn } from '../cn';
import { useSkeletonGate } from '../useSkeletonGate';
import type { ButtonSize } from './Button';
import { Skeleton } from './Skeleton';

type SlotSize = Exclude<ButtonSize, 'word'>;

type Props = {
  readonly gateKey: string;
  readonly size: SlotSize;
  readonly words: 'one' | 'two';
  readonly className?: string;
};

const HEIGHT_CLASS = {
  xs: 'h-6',
  sm: 'h-7',
  md: 'h-8',
} as const satisfies Record<SlotSize, string>;

const WIDTH_CLASS = {
  one: 'w-16',
  two: 'w-24',
} as const satisfies Record<Props['words'], string>;

export const ActionSlotSkeleton = ({ gateKey, size, words, className }: Props) => {
  const phase = useSkeletonGate({ gateKey, isLoaded: false });
  const isShown = phase === 'skeleton' || phase === 'fading';
  return (
    <span
      role="status"
      aria-label="Reading"
      data-skeleton-phase={phase}
      className={cn(
        'flex shrink-0 items-center',
        HEIGHT_CLASS[size],
        WIDTH_CLASS[words],
        className,
      )}
    >
      {isShown ? <Skeleton className="h-full w-full rounded-md" /> : null}
    </span>
  );
};
