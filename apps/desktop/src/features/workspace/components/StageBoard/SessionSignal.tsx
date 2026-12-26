import type { ReactNode } from 'react';
import { cn, FOCUS_RING } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly onPress: () => void;
  readonly children: ReactNode;
};

export const SessionSignal = ({ label, onPress, children }: Props) => (
  <button
    type="button"
    aria-label={label}
    onClick={(event) => {
      event.stopPropagation();
      onPress();
    }}
    className={cn(
      'flex min-w-0 cursor-pointer rounded-sm text-left hover:text-foreground focus-visible:ring-inset',
      FOCUS_RING,
    )}
  >
    {children}
  </button>
);
