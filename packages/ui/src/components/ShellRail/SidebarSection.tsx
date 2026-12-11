import type { ReactNode, RefObject } from 'react';
import { cn } from '../../cn';
import { Eyebrow } from '../Eyebrow';
import { ScrollFade } from '../ScrollFade';

type SidebarScroll = 'none' | 'fill' | 'cap';

type Props = {
  readonly label: string;
  readonly scroll?: SidebarScroll;
  readonly viewportRef?: RefObject<HTMLDivElement | null>;
  readonly onViewportScroll?: () => void;
  readonly children: ReactNode;
};

const SCROLL_ROOT_CLASS: Record<Exclude<SidebarScroll, 'none'>, string> = {
  fill: 'min-h-0 flex-1',
  cap: 'max-h-60 shrink-0',
};

export const SidebarSection = ({
  label,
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
    className={cn('flex flex-col gap-0.5', scroll === 'fill' && 'min-h-24 flex-1')}
  >
    <div className="px-2 pb-1 pt-2">
      <Eyebrow label={label} muted />
    </div>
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
