import { cn, PANE_RHYTHM, PaneShell } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { WorkTimeProvider } from '../../../workTreeModel/WorkTimeProvider';
import { AgentsReadError } from './AgentsReadError';
import { CentralColumn } from './CentralColumn';
import { SessionDropPill } from './SessionDropPill';
import { TaskDragLayer } from './TaskDragLayer';
import { WhereWeAre } from './WhereWeAre';

type Props = {
  readonly session: Session;
};

export const SessionOverviewPane = ({ session }: Props) => (
  <PaneShell page="overview" animationClassName="animate-fade-in">
    <div className={cn('min-w-0 pt-default', PANE_RHYTHM.stack)}>
      <div className="flex min-w-0 flex-col gap-tight empty:hidden">
        <AgentsReadError sessionId={session.id} />
        <WhereWeAre key={session.id} session={session} />
        <SessionDropPill />
      </div>
      <WorkTimeProvider sessionId={session.id} workspaceId={session.workspaceId}>
        <CentralColumn session={session} />
      </WorkTimeProvider>
    </div>
    <TaskDragLayer />
  </PaneShell>
);
