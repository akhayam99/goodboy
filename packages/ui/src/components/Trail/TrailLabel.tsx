import type { CSSProperties } from 'react';
import { cn } from '../../cn';

type Props = {
  readonly label: string;
  readonly isCurrent: boolean;
  readonly isIconOnly: boolean;
  readonly delayStyle?: CSSProperties;
};

export const TrailLabel = ({ label, isCurrent, isIconOnly, delayStyle }: Props) => (
  <span
    data-trail-label={isIconOnly ? 'hidden' : 'shown'}
    style={delayStyle}
    className={cn(
      'grid min-w-0 overflow-hidden',
      'motion-safe:transition-[grid-template-columns] motion-safe:duration-base motion-safe:ease-enter',
      isIconOnly ? 'grid-cols-[0fr]' : 'grid-cols-[1fr]',
    )}
  >
    <span
      aria-current={isCurrent ? 'page' : undefined}
      aria-hidden={isIconOnly ? true : undefined}
      style={delayStyle}
      className={cn(
        'min-w-0 truncate',
        'motion-safe:transition-[opacity,padding] motion-safe:duration-quick motion-safe:ease-enter motion-reduce:transition-opacity motion-reduce:duration-quick',
        isIconOnly ? 'pl-0 opacity-0' : 'pl-2 opacity-100',
      )}
    >
      {label}
    </span>
  </span>
);
