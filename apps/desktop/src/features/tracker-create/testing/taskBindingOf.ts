import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type ProjectId,
  type WorkspaceId,
} from '@goodboy/types';

type Params = {
  readonly provider: 'linear' | 'jira' | 'gitlab';
  readonly workspaceId: WorkspaceId;
  readonly projectId?: ProjectId | null;
};

const AT = brandId<IsoDateTime>({ value: '2026-12-20T10:00:00.000Z' });

export const taskBindingOf = ({
  provider,
  workspaceId,
  projectId = null,
}: Params): IntegrationBinding => {
  const base = {
    id: brandId<IntegrationBindingId>({ value: `binding-${provider}-${projectId ?? 'all'}` }),
    workspaceId,
    projectId,
    credentialId: brandId<IntegrationCredentialId>({ value: `credential-${provider}` }),
    createdAt: AT,
    updatedAt: AT,
  };
  switch (provider) {
    case 'linear':
      return {
        ...base,
        provider,
        config: { workspaceUrlKey: 'harborline', viewerUserId: 'user-robin', viewerName: 'Robin' },
      };
    case 'jira':
      return {
        ...base,
        provider,
        config: {
          siteUrl: 'https://harborline.example',
          email: 'robin@harborline.example',
          projectKey: 'LED',
        },
      };
    case 'gitlab':
      return {
        ...base,
        provider,
        config: { userName: 'Robin', userId: '7', host: 'https://gitlab.harborline.example' },
      };
    default: {
      const unreachable: never = provider;
      return unreachable;
    }
  }
};
