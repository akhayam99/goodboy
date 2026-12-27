import { useMemo, useRef, useState, type ReactNode } from 'react';
import { PANE_RHYTHM, PageHeadSlotContext, UnderHeadContext, cn } from '@goodboy/ui';
import { CondensedHeadContext } from '../condensedHeadContext';
import { SessionHeadSlotsContext, type SessionHeadSlots } from '../sessionHeadSlotsContext';
import { useHeadInset } from '../hooks/useHeadInset';

type Props = {
  readonly head: ReactNode;
  readonly children: ReactNode;
};

export const SessionHeadFrame = ({ head, children }: Props) => {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState<HTMLElement | null>(null);
  const [aside, setAside] = useState<HTMLElement | null>(null);
  const [lead, setLead] = useState<HTMLElement | null>(null);
  const [isCondensed, setIsCondensed] = useState(false);
  const condensed = useMemo(() => ({ isCondensed, setIsCondensed }), [isCondensed]);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);
  useHeadInset({ columnRef, headRef });
  const slots = useMemo<SessionHeadSlots>(
    () => ({
      page,
      aside,
      lead,
      frame,
      setPage,
    }),
    [page, aside, lead, frame],
  );
  return (
    <SessionHeadSlotsContext.Provider value={slots}>
      <CondensedHeadContext.Provider value={condensed}>
        <div ref={setFrame} data-session-head-frame="" className="flex h-full w-full min-w-0">
          <div ref={setLead} data-session-lead="" className="flex shrink-0 empty:hidden" />
          <div ref={columnRef} className="@container relative flex h-full min-w-0 flex-1 flex-col">
            <div
              ref={headRef}
              data-session-head-band=""
              className={cn(
                'relative z-40 shrink-0',
                isCondensed ? PANE_RHYTHM.head.condensedInset : PANE_RHYTHM.head.inset,
              )}
            >
              {head}
            </div>
            <PageHeadSlotContext.Provider value={page}>
              <UnderHeadContext.Provider value>{children}</UnderHeadContext.Provider>
            </PageHeadSlotContext.Provider>
          </div>
          <div ref={setAside} data-session-aside="" className="flex shrink-0 empty:hidden" />
        </div>
      </CondensedHeadContext.Provider>
    </SessionHeadSlotsContext.Provider>
  );
};
