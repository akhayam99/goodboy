import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { AccessNotice } from '../../connect/AccessNotice';
import type { ChecksHost } from '../checksViewOf';

type Host = ChecksHost | 'github';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly host: Host;
  readonly repoName: string;
  readonly isChecking: boolean;
  readonly error: string | null;
  readonly onCheckAgain: () => void;
};

const BODY = {
  github: "This GitHub access can't read checks.",
  gitlab: 'The GitLab token needs the api right.',
  bitbucket: "This Bitbucket token can't read pipelines.",
} as const satisfies Record<Host, string>;

export const ChecksDeniedNotice = ({
  workspaceId,
  host,
  repoName,
  isChecking,
  error,
  onCheckAgain,
}: Props) => (
  <AccessNotice
    workspaceId={workspaceId}
    tool={host}
    need="write"
    right={host === 'github' ? 'repo' : null}
    title={`Allow ${host === 'gitlab' ? 'pipeline' : 'checks'} access for ${repoName}`}
    body={BODY[host]}
    detail={error}
    openLabel="Give it access"
    actions={
      <Button variant="secondary" size="sm" isBusy={isChecking} onClick={onCheckAgain}>
        Check again
      </Button>
    }
    onDone={onCheckAgain}
  />
);
