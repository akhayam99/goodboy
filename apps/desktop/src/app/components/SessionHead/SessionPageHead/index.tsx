import { useContext } from 'react';
import { PAGE_MEASURE, PageColumn, PANE_RHYTHM, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { ObjectMenuArea } from '../../../../features/actions/ObjectMenuArea';
import { OverviewTitle } from '../../../../features/session/components/SessionOverviewPane/OverviewTitle';
import { SessionCrumbs } from '../../../../features/session/components/SessionCrumbs';
import { SessionHeadSlotsContext } from '../../../../features/session/sessionHeadSlotsContext';
import { SessionHeadActions } from '../SessionHeadActions';

type Props = {
  readonly session: Session;
  readonly isConversation: boolean;
};

export const SessionPageHead = ({ session, isConversation }: Props) => {
  const slots = useContext(SessionHeadSlotsContext);
  return (
    <PageColumn width={isConversation ? PAGE_MEASURE.agent : 'column'}>
      <header
        data-session-head=""
        data-head-nav="crumbs"
        className={cn('flex min-w-0 shrink-0 flex-col', PANE_RHYTHM.head.rows)}
      >
        <ObjectMenuArea
          target={{ kind: 'session', sessionId: session.id }}
          anchorKey={`head:${session.id}`}
        >
          <div
            data-session-trail=""
            className={cn(
              'flex min-w-0 items-center justify-between gap-default',
              PANE_RHYTHM.head.trail,
            )}
          >
            <div data-session-trail-crumbs="" className="flex min-w-0 flex-1">
              <SessionCrumbs
                session={session}
                name={<OverviewTitle session={session} isTrail />}
                isPageNamed={slots?.isPageClaimed === true}
              />
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <SessionHeadActions session={session} isDetail />
            </div>
          </div>
        </ObjectMenuArea>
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
