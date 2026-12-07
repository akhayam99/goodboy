import { useContext } from 'react';
import { PAGE_MEASURE, PageColumn, PANE_RHYTHM, PaneTitleRow, cn } from '@goodboy/ui';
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
  const width = slots?.isReadingClaimed === true ? PAGE_MEASURE.agent : 'column';
  return (
    <PageColumn width={width}>
      <header
        data-session-head=""
        data-head-nav="crumbs"
        className={cn(
          'flex min-w-0 shrink-0 flex-col',
          PANE_RHYTHM.head.rows,
          PANE_RHYTHM.headerInset,
        )}
      >
        <PaneTitleRow
          title={<OverviewTitle session={session} />}
          isHeading={false}
          actions={<SessionHeadActions session={session} isDetail />}
        />
        <div className="flex min-w-0 items-center gap-3">
          <SessionCrumbs session={session} />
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
