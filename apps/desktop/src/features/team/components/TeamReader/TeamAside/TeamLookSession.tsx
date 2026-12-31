import type { SessionId, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { SkeletonText } from '@goodboy/ui';
import { useState } from 'react';
import type { LaunchSpec } from '../../../../inbox/launchSpecFor';
import { LaunchSessionForm } from '../../../../integrations/LaunchSessionForm';
import { bugSessionSpecOf } from '../../../bug/bugSessionSpecOf';
import { useThreadPermalink } from '../../../hooks/useThreadPermalink';
import type { TeamThreadMessage } from '../../../rows/teamRowTypes';

type StartedParams = { readonly sessionId: SessionId };

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly spec: LaunchSpec;
  readonly analysis: string;
  readonly label: string;
  readonly onClose: () => void;
  readonly onStarted: (params: StartedParams) => void;
};

export const TeamLookSession = ({
  workspaceId,
  thread,
  messages,
  spec,
  analysis,
  label,
  onClose,
  onStarted,
}: Props) => {
  const [opened] = useState({ thread, messages, spec, analysis });
  const link = useThreadPermalink({
    workspaceId,
    thread: opened.thread,
    messages: opened.messages,
  });
  if (link.value === null && link.status !== 'failed') {
    return <SkeletonText lines={3} label="Reading the link of this thread" />;
  }
  return (
    <LaunchSessionForm
      workspaceId={workspaceId}
      spec={bugSessionSpecOf({
        spec: opened.spec,
        analysis: opened.analysis,
        permalink: link.value,
      })}
      label={label}
      onClose={onClose}
      onStarted={onStarted}
    />
  );
};
