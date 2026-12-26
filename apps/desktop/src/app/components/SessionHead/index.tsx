import { PageColumn, PANE_RHYTHM, PaneTitleRow, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { isTabView } from '../../../store/slices/navigation/isTabView';
import { sessionLocationOf } from '../../../store/slices/navigation/sessionLocationOf';
import { ObjectMenuArea } from '../../../features/actions/ObjectMenuArea';
import { OverviewFacts } from '../../../features/session/components/SessionOverviewPane/OverviewFacts';
import { SessionStateFact } from '../../../features/session/components/SessionOverviewPane/SessionStateFact';
import { OverviewTitle } from '../../../features/session/components/SessionOverviewPane/OverviewTitle';
import { SessionPageTabs } from '../SessionPageTabs';
import { SessionHeadActions } from './SessionHeadActions';
import { SessionPageHead } from './SessionPageHead';

type Props = {
  readonly session: Session;
};

export const SessionHead = ({ session }: Props) => {
  const sessionId = session.id;
  const detail = useAppStore((state) => {
    const { place } = sessionLocationOf({ state, sessionId });
    if (place.at !== 'session' || isTabView({ view: place.view })) {
      return 'none';
    }
    return place.view.agentId !== null && place.view.target === null ? 'conversation' : 'page';
  });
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
        <ObjectMenuArea target={{ kind: 'session', sessionId }} anchorKey={`head:${sessionId}`}>
          <PaneTitleRow
            title={<OverviewTitle session={session} />}
            meta={
              <span className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground">
                <SessionStateFact session={session} />
                <span aria-hidden>·</span>
                <OverviewFacts sessionId={sessionId} />
              </span>
            }
            isHeading
            actions={<SessionHeadActions session={session} />}
          />
        </ObjectMenuArea>
        <div className="flex min-w-0 items-center gap-default">
          <div className="flex min-w-0 flex-1 flex-col">
            <SessionPageTabs session={session} />
          </div>
        </div>
      </header>
    </PageColumn>
  );
};
