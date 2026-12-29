import type { MountId } from '@goodboy/types';
import { setupOfferKey, setupOfferOf } from '../../../../features/worktree/newWorktreeSettings';
import type { AppStore } from '../../../store';

type Params = {
  readonly get: () => Pick<AppStore, 'loadSetting' | 'mountSetupFacts'>;
  readonly mountId: MountId;
};

export const readMountSetupFact = async ({ get, mountId }: Params): Promise<string | null> => {
  const offer = setupOfferOf({ raw: await get().loadSetting(setupOfferKey({ mountId })) });
  if (offer?.state === 'done') {
    return null;
  }
  return offer?.fact ?? get().mountSetupFacts[mountId] ?? null;
};
