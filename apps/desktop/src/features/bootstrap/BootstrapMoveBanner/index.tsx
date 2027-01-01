import { useEffect, useState } from 'react';
import { Notice, formatError } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { selectMovingProject } from '../../../store/slices/bootstrap/selectMovingProject';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { MoveReport } from '../MoveReport';

type Props = {
  readonly sessionId: SessionId;
};

const resumed = new Set<string>();

export const BootstrapMoveBanner = ({ sessionId }: Props) => {
  const projectId = useAppStore((state) => selectMovingProject({ state, sessionId })?.id ?? null);
  const resumeBootstrapMove = useAppStore((state) => state.resumeBootstrapMove);
  const navigate = useAppStore((state) => state.navigate);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (projectId === null || resumed.has(projectId)) {
      return;
    }
    resumed.add(projectId);
    void resumeBootstrapMove({ projectId })
      .then((result) => {
        if (result.kind === 'moved') {
          navigate({ to: sessionPlace({ sessionId: result.session.id }) });
          return;
        }
        if (result.kind === 'refused') {
          setFailure(result.message);
        }
      })
      .catch((error: unknown) => setFailure(formatError(error)))
      .finally(() => resumed.delete(projectId));
  }, [projectId, resumeBootstrapMove, navigate]);

  if (failure !== null) {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="alert"
        className="bg-transparent"
        title={failure}
      />
    );
  }
  if (projectId === null) {
    return <MoveReport sessionId={sessionId} />;
  }
  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      className="bg-transparent"
      title="Moving your work into bootstrap"
      body="The folder stays as it is until the copy is checked."
    />
  );
};
