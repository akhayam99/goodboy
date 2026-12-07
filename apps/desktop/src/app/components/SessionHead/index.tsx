import { useContext } from 'react';
import { PAGE_MEASURE, PageColumn, PANE_RHYTHM, PaneTitleRow, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { isTabView } from '../../../store/slices/navigation/isTabView';
import { OverviewTitle } from '../../../features/session/components/SessionOverviewPane/OverviewTitle';
import { SessionHeadSlotsContext } from '../../../features/session/sessionHeadSlotsContext';
import { SessionPageTabs } from '../SessionPageTabs';
import { SessionHeadActions } from './SessionHeadActions';
import { SessionPageHead } from './SessionPageHead';

type Props = {
  readonly session: Session;
};

export const SessionHead = ({ session }: Props) => {
  const sessionId = session.id;
  const slots = useContext(SessionHeadSlotsContext);
  const isDetail = useAppStore((state) => {
    const { place } = captureLocation({ state });
    return (
      place.at === 'session' && place.sessionId === sessionId && !isTabView({ view: place.view })
    );
  });
  if (slots?.isRowClaimed === true) {
    return (
      <PageColumn width={slots.isReadingClaimed ? PAGE_MEASURE.agent : 'column'}>
        <header
          data-session-head=""
          data-head-nav="row"
          className={cn('flex min-w-0 shrink-0 flex-col', PANE_RHYTHM.headerInset)}
        >
          <div
            ref={slots.setRow}
            data-session-head-row=""
            className={cn('flex min-w-0 items-center gap-2', PANE_RHYTHM.headerRow)}
          />
        </header>
      </PageColumn>
    );
  }
  if (isDetail) {
    return <SessionPageHead session={session} />;
  }
  return (
    <PageColumn width="column">
      <header
        data-session-head=""
        data-head-nav="tabs"
        className={cn(
          'flex min-w-0 shrink-0 flex-col',
          PANE_RHYTHM.head.rows,
          PANE_RHYTHM.headerInset,
        )}
      >
        <PaneTitleRow
          title={<OverviewTitle session={session} />}
          isHeading
          actions={<SessionHeadActions session={session} isDetail={false} />}
        />
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <SessionPageTabs session={session} />
          </div>
        </div>
      </header>
    </PageColumn>
  );
};
