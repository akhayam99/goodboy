import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { HeadFoldContext, PANE_RHYTHM, UnderHeadContext, cn } from '@goodboy/ui';
import {
  SessionHeadSlotsContext,
  type HeadClaimParams,
  type SessionHeadSlots,
} from '../sessionHeadSlotsContext';
import { useHeadFold } from '../hooks/useHeadFold';
import { useHeadInset } from '../hooks/useHeadInset';

type Props = {
  readonly head: ReactNode;
  readonly children: ReactNode;
};

type Claims = Readonly<Record<HeadClaimParams['part'], number>>;

const NO_CLAIMS: Claims = { page: 0 };

const HEAD_FOLD = cn(
  'data-[head-fold=folded]:pb-1',
  'data-[head-fold=folded]:[&_[data-head-folds]]:hidden',
  'data-[head-fold=folded]:[&_[data-slot=pane-meta]]:hidden',
  'data-[head-fold=open]:[&_[data-head-folds]]:motion-safe:animate-fade-in',
  'data-[head-fold=open]:[&_[data-slot=pane-meta]]:motion-safe:animate-fade-in',
);

export const SessionHeadFrame = ({ head, children }: Props) => {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState<HTMLElement | null>(null);
  const [aside, setAside] = useState<HTMLElement | null>(null);
  const [lead, setLead] = useState<HTMLElement | null>(null);
  const [claims, setClaims] = useState<Claims>(NO_CLAIMS);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const headRef = useRef<HTMLDivElement | null>(null);
  useHeadInset({ columnRef, headRef });
  const headFold = useHeadFold({ headRef });
  const claim = useCallback(({ part, isClaimed }: HeadClaimParams) => {
    setClaims((current) => ({
      ...current,
      [part]: Math.max(0, current[part] + (isClaimed ? 1 : -1)),
    }));
  }, []);
  const slots = useMemo<SessionHeadSlots>(
    () => ({
      page,
      aside,
      lead,
      frame,
      isPageClaimed: claims.page > 0,
      setPage,
      claim,
    }),
    [page, aside, lead, frame, claims, claim],
  );
  return (
    <SessionHeadSlotsContext.Provider value={slots}>
      <div ref={setFrame} data-session-head-frame="" className="flex h-full w-full min-w-0">
        <div ref={setLead} data-session-lead="" className="flex shrink-0 empty:hidden" />
        <div ref={columnRef} className="@container relative flex h-full min-w-0 flex-1 flex-col">
          <div
            ref={headRef}
            data-session-head-band=""
            className={cn('group/head relative z-40 shrink-0', PANE_RHYTHM.head.under, HEAD_FOLD)}
          >
            {head}
          </div>
          <HeadFoldContext.Provider value={headFold}>
            <UnderHeadContext.Provider value>{children}</UnderHeadContext.Provider>
          </HeadFoldContext.Provider>
        </div>
        <div ref={setAside} data-session-aside="" className="flex shrink-0 empty:hidden" />
      </div>
    </SessionHeadSlotsContext.Provider>
  );
};
