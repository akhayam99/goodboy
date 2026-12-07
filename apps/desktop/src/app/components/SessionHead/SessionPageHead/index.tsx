import { useContext } from 'react';
import { PageColumn, PANE_RHYTHM, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { OverviewTitle } from '../../../../features/session/components/SessionOverviewPane/OverviewTitle';
import { SessionCrumbs } from '../../../../features/session/components/SessionCrumbs';
import { SessionHeadSlotsContext } from '../../../../features/session/sessionHeadSlotsContext';
import { SessionHeadActions } from '../SessionHeadActions';

type Props = {
  readonly session: Session;
};

export const SessionPageHead = ({ session }: Props) => {
  const slots = useContext(SessionHeadSlotsContext);
  return (
    <PageColumn width="column">
      <header
        data-session-head=""
        data-head-nav="crumbs"
        className={cn(
          'flex min-w-0 shrink-0 flex-col',
          PANE_RHYTHM.head.rows,
          PANE_RHYTHM.headerInset,
        )}
      >
        <div
          data-session-trail=""
          className={cn('flex min-w-0 items-center justify-between gap-3', PANE_RHYTHM.head.trail)}
        >
          <SessionCrumbs
            session={session}
            name={<OverviewTitle session={session} isTrail />}
            isPageNamed={slots?.isPageClaimed === true}
          />
          <div className="flex shrink-0 items-center gap-1">
            <SessionHeadActions session={session} isDetail />
          </div>
        </div>
        {slots === null ? null : (
          <div
            ref={slots.setPage}
            data-session-head-page=""
            className="flex min-w-0 flex-col empty:hidden"
          />
        )}
      </header>
    </PageColumn>
  );
};
