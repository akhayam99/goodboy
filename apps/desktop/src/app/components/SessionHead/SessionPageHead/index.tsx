import { useContext } from 'react';
import { ChevronRight } from '@goodboy/ui/icons';
import { ICON_SIZE, PAGE_MEASURE, PageColumn, PANE_RHYTHM, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { OverviewTitle } from '../../../../features/session/components/SessionOverviewPane/OverviewTitle';
import { SessionCrumbs } from '../../../../features/session/components/SessionCrumbs';
import { SessionHeadSlotsContext } from '../../../../features/session/sessionHeadSlotsContext';
import { SessionHeadActions } from '../SessionHeadActions';

type Props = {
  readonly session: Session;
  readonly isConversation: boolean;
};

const FOLDED = {
  head: 'group-data-[head-fold=folded]/head:flex-row group-data-[head-fold=folded]/head:items-center',
  trail: 'group-data-[head-fold=folded]/head:contents',
  crumbs:
    'group-data-[head-fold=folded]/head:max-w-48 group-data-[head-fold=folded]/head:flex-none group-data-[head-fold=folded]/head:[&_li:not(:first-child)]:hidden',
  separator: 'hidden shrink-0 text-faint-foreground group-data-[head-fold=folded]/head:block',
  page: 'group-data-[head-fold=folded]/head:order-2 group-data-[head-fold=folded]/head:flex-1',
  actions: 'group-data-[head-fold=folded]/head:order-3',
} as const;

export const SessionPageHead = ({ session, isConversation }: Props) => {
  const slots = useContext(SessionHeadSlotsContext);
  return (
    <PageColumn width={isConversation ? PAGE_MEASURE.agent : 'column'}>
      <header
        data-session-head=""
        data-head-nav="crumbs"
        className={cn('flex min-w-0 shrink-0 flex-col', PANE_RHYTHM.head.rows, FOLDED.head)}
      >
        <div
          data-session-trail=""
          className={cn(
            'flex min-w-0 items-center justify-between gap-default',
            PANE_RHYTHM.head.trail,
            FOLDED.trail,
          )}
        >
          <div
            data-session-trail-crumbs=""
            data-head-flip=""
            className={cn('flex min-w-0 flex-1', FOLDED.crumbs)}
          >
            <SessionCrumbs
              session={session}
              name={<OverviewTitle session={session} isTrail />}
              isPageNamed={slots?.isPageClaimed === true}
            />
          </div>
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            data-head-fold-separator=""
            className={FOLDED.separator}
          />
          <div data-head-flip="" className={cn('flex shrink-0 items-center gap-1', FOLDED.actions)}>
            <SessionHeadActions session={session} isDetail />
          </div>
        </div>
        {slots === null ? null : (
          <div
            ref={slots.setPage}
            data-session-head-page=""
            data-head-flip=""
            className={cn('flex min-w-0 flex-col empty:hidden', FOLDED.page)}
          />
        )}
      </header>
    </PageColumn>
  );
};
