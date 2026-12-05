import { getSetting } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { SETTING_REPO_TRUST_NOTICE } from './repoTrustKeys';

export const isRepoTrustNoticePending = async (): Promise<boolean> =>
  (await getSetting(tauriDatabase, SETTING_REPO_TRUST_NOTICE)) !== null;
