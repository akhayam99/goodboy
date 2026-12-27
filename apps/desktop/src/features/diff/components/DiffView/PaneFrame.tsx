import type { ReactNode, RefObject } from 'react';
import { PageColumn, ScrollFade } from '@goodboy/ui';

type Props = {
  readonly columnWidth: 'column' | 'full';
  readonly viewportRef: RefObject<HTMLDivElement | null>;
  readonly head: ReactNode;
  readonly children: ReactNode;
};

export const PaneFrame = ({ columnWidth, viewportRef, head, children }: Props) => (
  <div data-slot="diff-view" className="flex min-h-0 min-w-0 flex-1 flex-col">
    <PageColumn
      width={columnWidth}
      className="flex shrink-0 flex-col gap-tight pb-tight empty:hidden"
    >
      {head}
    </PageColumn>
    <ScrollFade className="min-h-0 flex-1" viewportRef={viewportRef} fadeSize={24} fadeEdges="end">
      <PageColumn width={columnWidth}>{children}</PageColumn>
    </ScrollFade>
  </div>
);
