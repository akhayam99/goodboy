import { deleteSetting } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { SETTING_REPO_TRUST_NOTICE } from './repoTrustKeys';

export const dismissRepoTrustNotice = (): Promise<void> =>
  deleteSetting(tauriDatabase, SETTING_REPO_TRUST_NOTICE);
