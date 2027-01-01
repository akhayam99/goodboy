import type { ReactNode, RefObject } from 'react';
import { cn } from '../../cn';
import { Eyebrow } from '../Eyebrow';
import { ScrollFade } from '../ScrollFade';

type SidebarScroll = 'none' | 'fill' | 'cap';

type Props = {
  readonly label: string;
  readonly isLabelShown?: boolean;
  readonly scroll?: SidebarScroll;
  readonly viewportRef?: RefObject<HTMLDivElement | null>;
  readonly onViewportScroll?: () => void;
  readonly children: ReactNode;
};

const SCROLL_ROOT_CLASS: Record<Exclude<SidebarScroll, 'none'>, string> = {
  fill: 'min-h-0 flex-1',
  cap: 'max-h-60 min-h-0',
};

export const SidebarSection = ({
  label,
  isLabelShown = true,
  scroll = 'none',
  viewportRef,
  onViewportScroll,
  children,
}: Props) => (
  <div
    role="group"
    aria-label={label}
    data-sidebar-section={label}
    data-sidebar-scroll={scroll === 'none' ? undefined : scroll}
    className={cn(
      'flex flex-col gap-0.5',
      scroll === 'fill' && 'min-h-16 flex-1',
      scroll === 'cap' && 'min-h-16',
    )}
  >
    {isLabelShown ? (
      <div data-sidebar-heading="" className="px-3 pb-1 pt-default">
        <Eyebrow label={label} muted />
      </div>
    ) : (
      <span aria-hidden data-sidebar-gap="" className="h-3 shrink-0" />
    )}
    {scroll === 'none' ? (
      children
    ) : (
      <ScrollFade
        className={SCROLL_ROOT_CLASS[scroll]}
        viewportClassName="flex flex-col gap-0.5"
        fadeSize="h-4"
        viewportRef={viewportRef}
        onViewportScroll={onViewportScroll}
      >
        {children}
      </ScrollFade>
    )}
  </div>
);
