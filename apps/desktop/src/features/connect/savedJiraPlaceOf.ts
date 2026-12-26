import type { IntegrationCredential } from '@goodboy/types';
import { savedBindingOf } from './savedBindingOf';

type Params = {
  readonly credential: IntegrationCredential;
};

type JiraPlace = {
  readonly site: string;
  readonly email: string;
};

export const savedJiraPlaceOf = async ({ credential }: Params): Promise<JiraPlace> => {
  const binding = await savedBindingOf({ provider: 'jira', credentialId: credential.id });
  if (binding !== null) {
    return { site: binding.config.siteUrl, email: binding.config.email };
  }
  return credential.account.includes('@')
    ? { site: '', email: credential.account }
    : { site: credential.account, email: '' };
};
