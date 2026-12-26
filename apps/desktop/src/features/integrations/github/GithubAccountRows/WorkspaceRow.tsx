import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useState } from 'react';
import { GithubTokenConnect } from '../../../connect/tools/GithubTokenConnect';
import { GithubFormBody } from '../GithubFormBody';
import type { GithubConnection } from '../useGithubConnection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly connection: GithubConnection;
};

export const WorkspaceRow = ({ workspaceId, workspaceName, connection }: Props) => {
  const [isOther, setIsOther] = useState(false);

  if (isOther) {
    return (
      <GithubTokenConnect
        workspaceId={workspaceId}
        repo={null}
        need="read"
        why={`Another account in ${workspaceName}`}
        hasHead
        isFlat={false}
        shouldTakeFocus
        onDone={() => setIsOther(false)}
        onClose={() => setIsOther(false)}
      />
    );
  }

  if (connection.isScoped) {
    return <GithubFormBody workspaceId={workspaceId} />;
  }

  return (
    <div className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground">
      <span className="min-w-0 flex-1 truncate">Uses the same account</span>
      <Button size="sm" variant="quiet" onClick={() => setIsOther(true)}>
        Use another account in {workspaceName}
      </Button>
    </div>
  );
};
