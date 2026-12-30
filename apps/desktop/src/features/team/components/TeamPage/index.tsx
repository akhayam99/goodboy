import type { SlackIntegrationBinding, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { SkeletonRows } from '@goodboy/ui';
import { useState } from 'react';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { useAppStore } from '../../../../store';
import { TeamBoardPage } from './TeamBoardPage';
import { TeamConnect } from './TeamConnect';
import { TeamPane } from './TeamPane';
import { TeamPicker } from './TeamPicker';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly asked: TeamThreadKey | null;
};

export const TeamPage = ({ workspaceId, asked }: Props) => {
  const isKnown = useAppStore((state) => state.workspaceIntegrations[workspaceId] !== undefined);
  const slack = useAppStore(
    (state) =>
      state.workspaceIntegrations[workspaceId]?.find(
        (binding): binding is SlackIntegrationBinding => binding.provider === 'slack',
      ) ?? null,
  );
  const hasNoChannel =
    slack !== null &&
    slack.config.hasSelectedChannels === true &&
    slack.config.isToldWhenNamed === undefined &&
    slack.config.followedChannels.length === 0;
  const [isPicking, setIsPicking] = useState(false);
  if (hasNoChannel && !isPicking) {
    setIsPicking(true);
  }

  if (!isKnown) {
    return (
      <StudioDetail>
        <TeamPane workspaceId={workspaceId}>
          <SkeletonRows label="Reading your channels" count={4} />
        </TeamPane>
      </StudioDetail>
    );
  }
  if (slack === null) {
    return (
      <StudioDetail>
        <TeamPane workspaceId={workspaceId}>
          <TeamConnect workspaceId={workspaceId} isAgain={false} />
        </TeamPane>
      </StudioDetail>
    );
  }
  if (isPicking && asked === null) {
    return (
      <StudioDetail>
        <TeamPane workspaceId={workspaceId}>
          <TeamPicker
            workspaceId={workspaceId}
            slack={slack}
            onPicked={() => setIsPicking(false)}
          />
        </TeamPane>
      </StudioDetail>
    );
  }
  return (
    <StudioDetail>
      <TeamBoardPage workspaceId={workspaceId} slack={slack} asked={asked} />
    </StudioDetail>
  );
};
