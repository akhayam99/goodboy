import type { ReactNode, RefObject } from 'react';
import { cn } from '../../cn';
import { Eyebrow } from '../Eyebrow';
import { useCurrentRowInView } from '../../useCurrentRowInView';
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

const ROOM_FOR_A_ROW = 'min-h-23 [@media(max-height:759px)]:min-h-19';

const CAP_ROOM =
  'shrink-0 has-[[data-session-row]~[data-session-row]]:min-h-23 has-[[data-session-row]~[data-session-row]]:shrink [@media(max-height:759px)]:has-[[data-session-row]~[data-session-row]]:min-h-19';

export const SidebarSection = ({
  label,
  isLabelShown = true,
  scroll = 'none',
  viewportRef,
  onViewportScroll,
  children,
}: Props) => {
  const rootRef = useCurrentRowInView();
  return (
    <div
      ref={scroll === 'none' || viewportRef !== undefined ? undefined : rootRef}
      role="group"
      aria-label={label}
      data-sidebar-section={label}
      data-sidebar-scroll={scroll === 'none' ? undefined : scroll}
      className={cn(
        'flex flex-col gap-0.5',
        scroll === 'fill' && [ROOM_FOR_A_ROW, 'flex-1'],
        scroll === 'cap' && CAP_ROOM,
      )}
    >
      {isLabelShown ? (
        <div
          data-sidebar-heading=""
          className="px-3 pb-1 pt-default [@media(max-height:759px)]:pt-0.5"
        >
          <Eyebrow label={label} muted />
        </div>
      ) : (
        <span
          aria-hidden
          data-sidebar-gap=""
          className="h-3 shrink-0 [@media(max-height:759px)]:h-1"
        />
      )}
      {scroll === 'none' ? (
        children
      ) : (
        <ScrollFade
          className={SCROLL_ROOT_CLASS[scroll]}
          viewportClassName="flex flex-col gap-0.5"
          fadeSize="h-2"
          viewportRef={viewportRef}
          onViewportScroll={onViewportScroll}
        >
          {children}
        </ScrollFade>
      )}
    </div>
  );
};
