import type { IntegrationCredentialId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { GitlabUser } from './client';

type ProofIssue = {
  readonly reference: string;
  readonly title: string;
};

export type GitlabTokenProof = {
  readonly user: GitlabUser;
  readonly scopes: ReadonlyArray<string> | null;
  readonly expiresAt: string | null;
  readonly projectCount: number | null;
  readonly knownProject: string | null;
  readonly issueCount: number | null;
  readonly issues: ReadonlyArray<ProofIssue>;
};

type Params = {
  readonly credentialId: IntegrationCredentialId;
  readonly host: string;
  readonly token: string | null;
  readonly projectPath: string | null;
};

export const gitlabTokenProof = ({
  credentialId,
  host,
  token,
  projectPath,
}: Params): Promise<GitlabTokenProof> =>
  invokeCommand<GitlabTokenProof>('gitlab_token_proof', {
    credentialId,
    host,
    token,
    projectPath,
  });
