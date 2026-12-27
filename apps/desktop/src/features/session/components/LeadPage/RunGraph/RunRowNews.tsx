import type { ReactNode } from 'react';
import { ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';

type Props = {
  readonly children: ReactNode;
  readonly facts: ReactNode;
};

export const RunRowNews = ({ children, facts }: Props) => (
  <span
    data-run-news=""
    className="flex min-w-0 items-baseline gap-x-tight text-ui text-muted-foreground group-hover/agent:text-foreground @max-[480px]/agents:flex-wrap"
  >
    <span className="line-clamp-2 min-w-0 wrap-anywhere group-aria-expanded/agent:line-clamp-none">
      {children}
    </span>
    {facts}
    <ChevronRight
      size={ICON_SIZE.row}
      aria-hidden
      className="shrink-0 self-center text-faint-foreground group-aria-expanded/agent:rotate-90"
    />
  </span>
);
