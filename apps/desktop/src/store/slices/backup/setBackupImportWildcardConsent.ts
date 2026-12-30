import type { WildcardConsentParams } from '../../../features/backup/wildcardConsent';
import type { SliceDeps } from '../../slice-types';

export const setBackupImportWildcardConsent =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ isAccepted }: WildcardConsentParams): void => {
    set({ hasBackupImportWildcardConsent: isAccepted });
  };
