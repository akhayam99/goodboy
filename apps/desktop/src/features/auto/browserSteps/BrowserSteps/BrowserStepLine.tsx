import type { ReactNode } from 'react';
import { StatusDot, type Tone } from '@goodboy/ui';

type Props = {
  readonly tone: Tone;
  readonly isPresent?: boolean;
  readonly children: ReactNode;
};

export const BrowserStepLine = ({ tone, isPresent = false, children }: Props) => (
  <li
    {...(isPresent && { 'aria-current': 'step' })}
    className="flex min-w-0 items-start gap-tight text-ui text-muted-foreground aria-[current=step]:text-foreground"
  >
    <span className="flex h-[1lh] w-4 shrink-0 items-center justify-center">
      <StatusDot tone={tone} size="sm" isRing={tone === 'neutral'} />
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
  </li>
);
