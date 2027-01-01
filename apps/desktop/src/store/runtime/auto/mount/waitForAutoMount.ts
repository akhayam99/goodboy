import { isFolderPlace } from '@goodboy/core/auto';
import { brandId, type MountId } from '@goodboy/types';
import { mountReadiness } from '../../../slices/project-mounts/prepareNewWorktree/mountReadiness';
import { readMountSetupFact } from '../../../slices/project-mounts/prepareNewWorktree/readMountSetupFact';
import type { GetFn } from '../../../slice-types';
import type { WaitForMountParams } from '../ports';

type Params = {
  readonly get: GetFn;
  readonly params: WaitForMountParams;
};

export const waitForAutoMount = async ({ get, params }: Params): Promise<string | null> => {
  if (isFolderPlace({ mount: { id: params.mountId } })) {
    return null;
  }
  const mountId = brandId<MountId>({ value: params.mountId });
  await mountReadiness.wait({ mountId });
  return readMountSetupFact({ get, mountId });
};
