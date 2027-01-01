import { seedRepoTrust } from '../../../features/repoTrust/seedRepoTrust';
import { seedSetupTrust } from '../../../features/repoTrust/seedSetupTrust';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
};

export const seedRepoTrustOnBoot = async ({ get }: Params): Promise<void> => {
  const count = await seedRepoTrust().catch(() => 0);
  await seedSetupTrust().catch((error: unknown) =>
    get().reportError({
      recovery: NOTHING_CHANGED,
      title: "Couldn't keep the setup of your projects running by itself",
      error,
    }),
  );
  await import('../../../features/repoTrust/seedSkillTrust')
    .then(({ seedSkillTrust }) => seedSkillTrust())
    .catch((error: unknown) =>
      get().reportError({
        recovery: NOTHING_CHANGED,
        title: "Couldn't keep the skills of your trusted repositories loading",
        error,
      }),
    );
  if (count === 0) {
    return;
  }
  await get().emitNotification({
    kind: 'project-adopted',
    severity: 'success',
    title: 'Your projects keep their agent config',
    body: `Their settings, hooks and tools stay loaded. Review them in Workspace, Rules.`,
  });
};
