import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { useAppStore } from '../../../store';
import { mailReaderModelsOf } from './mailReaderModelsOf';
import type { MailReader } from './mailWorkTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly skipped?: ReadonlyArray<ProviderId>;
};

export const mailReaderOf = ({ workspaceId, skipped = [] }: Params): MailReader | null => {
  const first = mailReaderModelsOf({ state: useAppStore.getState(), workspaceId }).find(
    ({ providerId }) => !skipped.includes(providerId),
  );
  if (first === undefined) {
    return null;
  }
  return { providerId: first.providerId, label: PROVIDER_LABEL[first.providerId] };
};
