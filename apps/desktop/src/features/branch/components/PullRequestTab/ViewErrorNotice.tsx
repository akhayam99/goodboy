import type { PullRequestFailureKind } from '@goodboy/core/review-source';
import { Button, Notice } from '@goodboy/ui';
import type { PullRequestHost, WorkspaceId } from '@goodboy/types';
import { AccessNotice } from '../../../connect/AccessNotice';

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly host: PullRequestHost;
  readonly kind: PullRequestFailureKind | null;
  readonly error: string;
  readonly onReload: () => void;
};

export const ViewErrorNotice = ({ workspaceId, host, kind, error, onReload }: Props) => {
  const retry = (
    <Button size="sm" variant="secondary" onClick={onReload}>
      Retry
    </Button>
  );
  if (host === 'gitlab' && kind === 'denied' && workspaceId !== null) {
    return (
      <AccessNotice
        workspaceId={workspaceId}
        tool="gitlab"
        need="write"
        title="This merge request needs more GitLab access"
        body="The GitLab token needs the api right."
        detail={error}
        openLabel="Give it access"
        actions={retry}
        onDone={onReload}
      />
    );
  }
  if (host === 'github') {
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title="Couldn't read the activity"
        body={error}
        actions={retry}
      />
    );
  }
  return (
    <Notice
      tone="danger"
      placement="inline"
      role="alert"
      title="Couldn't read the activity"
      detail={error}
      actions={retry}
    />
  );
};
