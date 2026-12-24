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
  <header data-slot="page-head" className="flex min-w-0 shrink-0 items-start gap-default">
    <div className={cn('flex shrink-0 items-center', PANE_RHYTHM.headerRow)}>
      <BackButton word={back.word} onBack={back.onBack} />
    </div>
    {children}
    {end}
  </header>
);
