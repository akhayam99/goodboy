import type { WorkspaceId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { useAppStore } from '../../../store';
import { mailReaderModelsOf } from './mailReaderModelsOf';
import type { MailReader } from './mailWorkTypes';

type Params = { readonly workspaceId: WorkspaceId };

export const mailReaderOf = ({ workspaceId }: Params): MailReader | null => {
  const [first] = mailReaderModelsOf({ state: useAppStore.getState(), workspaceId });
  if (first === undefined) {
    return null;
  }
  return { providerId: first.providerId, label: PROVIDER_LABEL[first.providerId] };
};
