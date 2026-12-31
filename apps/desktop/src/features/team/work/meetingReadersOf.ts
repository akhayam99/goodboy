import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailReaderModelsOf } from '../../mail/work/mailReaderModelsOf';
import { mayReadOf } from '../../voice/privateReads/mayReadOf';

type Params = { readonly workspaceId: WorkspaceId };

export const meetingReadersOf = async ({
  workspaceId,
}: Params): Promise<ReadonlyArray<ProviderId>> => {
  const { loadSetting } = useAppStore.getState();
  try {
    const mayRead = await mayReadOf({
      reads: ['meetings'],
      loadSetting: ({ settingKey }) => loadSetting(settingKey),
    });
    return mailReaderModelsOf({ state: useAppStore.getState(), workspaceId })
      .map(({ providerId }) => providerId)
      .filter((providerId) => mayRead({ providerId }));
  } catch {
    return [];
  }
};
