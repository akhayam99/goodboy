import { PageColumn, PANE_RHYTHM, PaneTitleRow, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { isTabView } from '../../../store/slices/navigation/isTabView';
import { OverviewTitle } from '../../../features/session/components/SessionOverviewPane/OverviewTitle';
import { FoldedTabPill } from '../../../shared/components/FoldedTabPill';
import { SessionPageTabs } from '../SessionPageTabs';
import { useCurrentPage } from '../SessionPageTabs/useCurrentPage';
import { SessionHeadActions } from './SessionHeadActions';
import { SessionPageHead } from './SessionPageHead';

type Props = {
  readonly session: Session;
};

export const SessionHead = ({ session }: Props) => {
  const sessionId = session.id;
  const detail = useAppStore((state) => {
    const { place } = captureLocation({ state });
    if (
      place.at !== 'session' ||
      place.sessionId !== sessionId ||
      isTabView({ view: place.view })
    ) {
      return 'none';
    }
    return place.view.agentId !== null && place.view.target === null ? 'conversation' : 'page';
  });
  const { page } = useCurrentPage({ session });
  if (detail !== 'none') {
    return <SessionPageHead session={session} isConversation={detail === 'conversation'} />;
  }
  return (
    <PageColumn width="column">
      <header
        data-session-head=""
        data-head-nav="tabs"
        className={cn('flex min-w-0 shrink-0 flex-col', PANE_RHYTHM.head.rows)}
      >
        <PaneTitleRow
          title={<OverviewTitle session={session} />}
          isHeading
          badge={page === null ? null : <FoldedTabPill label={page.label} />}
          actions={<SessionHeadActions session={session} isDetail={false} />}
        />
        <div data-head-folds="" className="flex min-w-0 items-center gap-default">
          <div className="flex min-w-0 flex-1 flex-col">
            <SessionPageTabs session={session} />
          </div>
        </div>
      </header>
    </PageColumn>
  );
};
