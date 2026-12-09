import type { Session } from '@goodboy/types';
import { ArchivedRestore } from './ArchivedRestore';
import { OverviewActions } from './OverviewActions';

type Props = {
  readonly session: Session;
};

export const OverviewHeaderActions = ({ session }: Props) => {
  const isArchived = session.archivedAt != null;
  return (
    <div className="flex items-center gap-tight">
      {isArchived ? <ArchivedRestore session={session} /> : <OverviewActions session={session} />}
    </div>
  );
};
