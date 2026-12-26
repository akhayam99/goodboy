import type { IntegrationCredentialId, WorkspaceIntegrationProvider } from '@goodboy/types';
import { bitbucketConnect } from '../../../features/integrations/bitbucket/client';
import { gitlabConnect } from '../../../features/integrations/gitlab/client';
import { jiraConnect } from '../../../features/integrations/jira/client';
import { linearConnect } from '../../../features/integrations/linear/client';
import { sentryConnect } from '../../../features/integrations/sentry/client';
import { slackConnect } from '../../../features/integrations/slack/client';

type Params = {
  readonly provider: WorkspaceIntegrationProvider;
  readonly credentialId: IntegrationCredentialId;
  readonly secret: string;
};

export const storeToolSecret = ({ provider, credentialId, secret }: Params): Promise<void> => {
  switch (provider) {
    case 'linear':
      return linearConnect(credentialId, secret);
    case 'gitlab':
      return gitlabConnect(credentialId, secret);
    case 'sentry':
      return sentryConnect(credentialId, secret);
    case 'jira':
      return jiraConnect({ credentialId, apiToken: secret });
    case 'bitbucket':
      return bitbucketConnect({ credentialId, apiToken: secret });
    case 'slack':
      return slackConnect({ credentialId, userToken: secret });
    default: {
      const unreachable: never = provider;
      return unreachable;
    }
  }
};
