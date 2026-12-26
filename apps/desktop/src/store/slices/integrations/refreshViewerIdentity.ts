import type {
  BitbucketIntegrationBinding,
  GitlabIntegrationBinding,
  IntegrationBindingConfig,
  WorkspaceId,
} from '@goodboy/types';
import { bitbucketValidateConnection } from '../../../features/integrations/bitbucket/client';
import { gitlabTokenProof } from '../../../features/integrations/gitlab/gitlabTokenProof';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { viewerNameOf, type ViewerBinding } from '../thread-reads/viewerNameOf';
import { commitIntegrationConnection } from './commitIntegrationConnection';
import { configFromBitbucketConnection } from './configFromBitbucketConnection';
import { configFromGitlabUser } from './configFromGitlabUser';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type BindingParams = {
  readonly binding: ViewerBinding;
};

type GitlabParams = {
  readonly binding: GitlabIntegrationBinding;
};

type BitbucketParams = {
  readonly binding: BitbucketIntegrationBinding;
};

export type IdentityRefresh = 'refreshed' | 'failed' | 'stale';

const gitlabConfigOf = async ({ binding }: GitlabParams): Promise<IntegrationBindingConfig> => {
  const host = binding.config.host;
  const proof = await gitlabTokenProof({
    credentialId: binding.credentialId,
    host,
    token: null,
    projectPath: null,
  });
  return {
    ...binding.config,
    ...configFromGitlabUser(proof.user),
    host,
    ...(proof.scopes !== null && { scopes: proof.scopes }),
    ...(proof.expiresAt !== null && { endsAt: proof.expiresAt }),
  };
};

const bitbucketConfigOf = async ({
  binding,
}: BitbucketParams): Promise<IntegrationBindingConfig> => {
  const connection = await bitbucketValidateConnection({
    credentialId: binding.credentialId,
    workspaceSlug: binding.config.workspaceSlug,
    email: binding.config.email,
    apiToken: null,
  });
  return {
    ...binding.config,
    ...configFromBitbucketConnection({ connection }),
    email: binding.config.email,
  };
};

const configOf = ({ binding }: BindingParams): Promise<IntegrationBindingConfig> =>
  binding.provider === 'gitlab' ? gitlabConfigOf({ binding }) : bitbucketConfigOf({ binding });

const hasUnreadFacts = ({ binding }: BindingParams): boolean =>
  viewerNameOf({ binding }) === '' ||
  (binding.provider === 'gitlab' && binding.config.scopes === undefined);

type DepsParams = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const refreshViewerIdentity = ({ set, get }: DepsParams) => {
  const latest = createLatestOnly();
  const refreshOne = async ({ binding }: BindingParams): Promise<IdentityRefresh> => {
    const claimed = latest.claim({ key: binding.id });
    const config = await configOf({ binding }).then(
      (value) => value,
      () => null,
    );
    if (!claimed.isCurrent()) {
      return 'stale';
    }
    if (config === null) {
      return 'failed';
    }
    if (JSON.stringify(config) === JSON.stringify(binding.config)) {
      return 'refreshed';
    }
    return commitIntegrationConnection({
      set,
      workspaceId: binding.workspaceId,
      projectId: binding.projectId ?? undefined,
      provider: binding.provider,
      credentialId: binding.credentialId,
      expectedId: binding.credentialId,
      config,
      newCredential: null,
      storeSecret: async () => undefined,
    }).then(
      () => 'refreshed' as const,
      () => 'failed' as const,
    );
  };
  return async ({ workspaceId }: Params): Promise<ReadonlyArray<IdentityRefresh>> => {
    const missing = (get().workspaceIntegrations[workspaceId] ?? []).filter(
      (binding): binding is ViewerBinding =>
        (binding.provider === 'gitlab' || binding.provider === 'bitbucket') &&
        hasUnreadFacts({ binding }),
    );
    return Promise.all(missing.map((binding) => refreshOne({ binding })));
  };
};
