import { brandId, type MountId } from '@goodboy/types';
import { mountReadiness } from '../../../slices/project-mounts/prepareNewWorktree/mountReadiness';
import type { GetFn } from '../../../slice-types';
import type { WaitForMountParams } from '../ports';

type Params = {
  readonly get: GetFn;
  readonly params: WaitForMountParams;
};

export const waitForAutoMount = async ({ get, params }: Params): Promise<string | null> => {
  await mountReadiness.wait({ mountId: brandId<MountId>({ value: params.mountId }) });
  return get().mountSetupFacts[params.mountId] ?? null;
};
