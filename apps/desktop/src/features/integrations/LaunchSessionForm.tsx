import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { LaunchSpec } from '../inbox/launchSpecFor';
import { LaunchSessionPanel } from './components/LaunchSessionPanel';

type StartedParams = { readonly sessionId: SessionId };

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly spec: LaunchSpec;
  readonly label: string;
  readonly onClose: () => void;
  readonly onStarted?: (params: StartedParams) => void;
};

export const LaunchSessionForm = ({ workspaceId, spec, label, onClose, onStarted }: Props) => (
  <LaunchSessionPanel
    workspaceId={workspaceId}
    linkedSessionId={null}
    goalSeed={spec.goalSeed}
    seedTitle={spec.title ?? null}
    externalTask={spec.externalTask}
    startLabel={label}
    briefSource={spec.briefSource}
    focusRequest={1}
    isWhole
    onCancel={onClose}
    onClose={onClose}
    {...(onStarted !== undefined && { onStarted })}
  />
);
