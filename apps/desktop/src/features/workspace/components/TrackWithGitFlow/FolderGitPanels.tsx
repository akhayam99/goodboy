import { Suspense, useId } from 'react';
import { FieldError, Notice, SkeletonRows } from '@goodboy/ui';
import type { Project } from '@goodboy/types';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';
import { TrackWithGitFlow } from './index';
import type { FolderGitActions } from './useFolderGitActions';

const PublishPanel = lazyNamed({
  load: () => import('../../../bootstrap/PublishPanel'),
  pick: ({ PublishPanel }) => PublishPanel,
});

type Props = {
  readonly project: Project;
  readonly git: FolderGitActions;
};

export const FolderGitPanels = ({ project, git }: Props) => {
  const errorId = useId();
  return (
    <>
      <FieldError id={errorId} error={git.error} />
      {git.panel === 'track' ? (
        <TrackWithGitFlow project={project} onCancel={git.close} onTracked={git.settleTracked} />
      ) : null}
      {git.panel === 'tracked' ? (
        <Notice
          tone="success"
          placement="inline"
          role="status"
          title={`${project.name} is tracked with git.`}
        />
      ) : null}
      {git.panel === 'publish' ? (
        <Suspense fallback={<SkeletonRows label="Loading the publish form" />}>
          <PublishPanel project={project} onPublished={git.close} onCancel={git.close} />
        </Suspense>
      ) : null}
    </>
  );
};
