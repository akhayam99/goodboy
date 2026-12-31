import { Suspense, useState } from 'react';
import { Button, Notice, SkeletonRows } from '@goodboy/ui';
import type { Project, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { lazyNamed } from '../../../../../shared/lib/lazyNamed';
import { MountActionsMenu } from './MountActionsMenu';

const PublishPanel = lazyNamed({
  load: () => import('../../../../bootstrap/PublishPanel'),
  pick: ({ PublishPanel }) => PublishPanel,
});

type Props = {
  readonly sessionId: SessionId;
  readonly project: Project;
  readonly stage: 'first-lap' | 'moving';
};

type RemoteLineParams = {
  readonly isChecking: boolean;
  readonly isUnreachable: boolean;
};

const remoteLineOf = ({ isChecking, isUnreachable }: RemoteLineParams): string | null => {
  if (isChecking) {
    return 'Checking the remote';
  }
  if (isUnreachable) {
    return "Couldn't check the remote. Publishing needs it to answer.";
  }
  return null;
};

export const LapPublishNotice = ({ sessionId, project, stage }: Props) => {
  const probe = useAppStore((state) => state.bootstrapRemoteProbe[project.id]?.probe ?? null);
  const probeProjectRemote = useAppStore((state) => state.probeProjectRemote);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  if (probe?.kind === 'main-present' || stage === 'moving') {
    return null;
  }

  const hasRemote = project.remoteUrl !== undefined && project.remoteUrl !== '';
  const isChecking = hasRemote && (probe === null || isRetrying);
  const isUnreachable = !isChecking && hasRemote && probe?.kind === 'unreachable';
  const retry = () => {
    setIsRetrying(true);
    void probeProjectRemote({ projectId: project.id }).finally(() => setIsRetrying(false));
  };

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <Notice
        tone="info"
        placement="row"
        role="status"
        title="Not published yet"
        body={remoteLineOf({ isChecking, isUnreachable })}
        actions={
          <>
            {isUnreachable ? (
              <Button variant="secondary" size="sm" onClick={retry}>
                Retry
              </Button>
            ) : null}
            {isPublishing ? null : (
              <Button variant="secondary" size="sm" onClick={() => setIsPublishing(true)}>
                Publish
              </Button>
            )}
            <MountActionsMenu
              sessionId={sessionId}
              projectId={project.id}
              workspaceId={project.workspaceId}
              projectName={project.name}
              worktreePath={project.rootPath}
            />
          </>
        }
      >
        {isPublishing ? (
          <Suspense fallback={<SkeletonRows label="Loading publish form" />}>
            <PublishPanel
              project={project}
              onPublished={() => setIsPublishing(false)}
              onCancel={() => setIsPublishing(false)}
            />
          </Suspense>
        ) : null}
      </Notice>
    </div>
  );
};
