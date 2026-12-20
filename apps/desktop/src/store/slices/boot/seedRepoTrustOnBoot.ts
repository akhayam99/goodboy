import { seedRepoTrust } from '../../../features/repoTrust/seedRepoTrust';
import type { GetFn } from './types';
import { NAMES } from '../../../shared/utils/names';

type Params = {
  readonly get: GetFn;
};

export const seedRepoTrustOnBoot = async ({ get }: Params): Promise<void> => {
  const count = await seedRepoTrust().catch(() => 0);
  if (count === 0) {
    return;
  }
  await get().emitNotification({
    kind: 'project-adopted',
    severity: 'success',
    title: 'Your projects keep their agent config',
    body: `Their settings, hooks and tools stay loaded. Review them in ${NAMES.workspacePage}, ${NAMES.rules}.`,
  });
};
