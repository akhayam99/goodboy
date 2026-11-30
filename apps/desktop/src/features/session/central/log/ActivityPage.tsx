import { PaneShell } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { QuestionsPane } from '../../components/SessionWorkspace/parts/QuestionsPane';
import { LogPane } from './LogPane';

type Props = {
  readonly session: Session;
};

export const ActivityPage = ({ session }: Props) => (
  <PaneShell page="activity">
    <div className="flex min-w-0 flex-col gap-4">
      <QuestionsPane session={session} />
      <LogPane session={session} />
    </div>
  </PaneShell>
);
