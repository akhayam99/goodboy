import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { SettingsFold } from '../../../../shared/components/SettingsFold';
import { useRecentDecisions } from '../../../../shared/hooks/useRecentDecisions';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { useAppStore } from '../../../../store';
import { RecentDecisions } from './RecentDecisions';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type TitleParams = {
  readonly id: SessionId;
};

export const RecentDecisionsFold = ({ workspaceId }: Props) => {
  const sessionIds = useAppStore(
    useShallow((state): ReadonlyArray<SessionId> =>
      state.sessions
        .filter((session) => session.workspaceId === workspaceId)
        .map((session) => session.id),
    ),
  );
  const titles = useAppStore(
    useShallow((state): ReadonlyArray<string> =>
      state.sessions
        .filter((session) => session.workspaceId === workspaceId)
        .map((session) => sessionTitle({ session })),
    ),
  );
  const reads = useRecentDecisions({ sessionIds });
  const titleOf = ({ id }: TitleParams): string =>
    titles[sessionIds.indexOf(id)] ?? 'a closed session';
  const isKnown = !reads.isLoading && reads.error === null;
  return (
    <SettingsFold
      label="Recent decisions"
      note={
        isKnown ? (reads.decisions.length === 0 ? 'None' : String(reads.decisions.length)) : null
      }
    >
      <RecentDecisions reads={reads} titleOf={titleOf} />
    </SettingsFold>
  );
};
