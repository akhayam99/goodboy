import type { ReactNode } from 'react';
import { cn } from '../cn';
import { PANE_RHYTHM } from '../paneRhythm';
import { BackButton } from './BackButton';

export type PageBack = {
  readonly word: string | null;
  readonly onBack: () => void;
};

type Props = {
  readonly back: PageBack;
  readonly end?: ReactNode;
  readonly children: ReactNode;
};

export const PageHead = ({ back, end = null, children }: Props) => (
  <header data-slot="page-head" className="flex min-w-0 shrink-0 flex-col">
    <div
      className={cn(
        'flex min-w-0 items-center justify-between gap-default',
        PANE_RHYTHM.headerBack,
      )}
    >
      <BackButton word={back.word} onBack={back.onBack} />
      {end === null ? null : (
        <div data-slot="page-head-end" className="flex shrink-0 items-center gap-1">
          {end}
        </div>
      )}
    </div>
    {children}
  </header>
);
