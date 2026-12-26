import type { IntegrationCredentialId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { BitbucketConnection } from './client';

export type BitbucketTokenProof = {
  readonly connection: BitbucketConnection;
  readonly repoCount: number | null;
  readonly canReadRepos: boolean;
};

type Params = {
  readonly credentialId: IntegrationCredentialId;
  readonly workspaceSlug: string;
  readonly email: string;
  readonly apiToken: string | null;
};

export const bitbucketTokenProof = ({
  credentialId,
  workspaceSlug,
  email,
  apiToken,
}: Params): Promise<BitbucketTokenProof> =>
  invokeCommand<BitbucketTokenProof>('bitbucket_token_proof', {
    credentialId,
    workspaceSlug,
    email,
    apiToken,
  });
