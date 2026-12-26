import type { Project, ProviderId, WorkspaceId } from '@goodboy/types';
import { FirstTask } from '../FirstTask';
import { LaunchStep } from './LaunchStep';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly folder: Project;
  readonly agentId: ProviderId;
  readonly isLocked: boolean;
  readonly onStarted: () => void;
};

const TITLE = 'What should get done first?';

export const TaskStep = ({ workspaceId, folder, agentId, isLocked, onStarted }: Props) => (
  <LaunchStep ordinal={3} status="current" title={TITLE} isLast>
    <FirstTask
      workspaceId={workspaceId}
      folder={folder}
      agentId={agentId}
      isLocked={isLocked}
      label={TITLE}
      onStarted={onStarted}
    />
  </LaunchStep>
);
