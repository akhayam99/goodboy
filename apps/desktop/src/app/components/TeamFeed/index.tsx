import { Suspense } from 'react';
import { useAppStore } from '../../../store';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { selectSlackKey } from './selectSlackKey';

const RunTeamFeed = lazyNamed({
  load: () => import('./RunTeamFeed'),
  pick: ({ RunTeamFeed }) => RunTeamFeed,
});

export const TeamFeed = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const slackKey = useAppStore((state) => selectSlackKey({ state, workspaceId }));
  return workspaceId !== null && slackKey !== null ? (
    <Suspense fallback={null}>
      <RunTeamFeed key={workspaceId} workspaceId={workspaceId} slackKey={slackKey} />
    </Suspense>
  ) : null;
};
