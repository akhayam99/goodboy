import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const trackerBindingsOf = ({ workspaceId }: Params): ReadonlyArray<IntegrationBinding> => {
  const base = {
    id: brandId<IntegrationBindingId>({ value: 'binding' }),
    workspaceId,
    projectId: null,
    credentialId: brandId<IntegrationCredentialId>({ value: 'credential' }),
    createdAt: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }),
    updatedAt: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }),
  };
  const email = 'robin@example.com';
  return [
    {
      ...base,
      provider: 'linear',
      config: { workspaceUrlKey: 'northwind', viewerUserId: 'u1', viewerName: 'Robin Hale' },
    },
    { ...base, provider: 'sentry', config: { org: 'northwind', project: 'payments-api' } },
    {
      ...base,
      provider: 'gitlab',
      config: { userName: 'Robin Hale', userId: '7', host: 'https://gitlab.example.com' },
    },
    {
      ...base,
      provider: 'jira',
      config: { siteUrl: 'https://acme.example.com', email, projectKey: 'ACME' },
    },
    {
      ...base,
      provider: 'bitbucket',
      config: { workspaceSlug: 'acme', email, accountId: 'robin-account' },
    },
  ];
};
