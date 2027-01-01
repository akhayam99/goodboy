import { getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { inspectRepoTrust } from './inspectRepoTrust';
import { listTrustProjects } from './listTrustProjects';
import { SETTING_REPO_SETUP_SEEDED, SETUP_DIGEST } from './repoTrustKeys';
import { saveTrustEntries } from './saveTrustEntries';

const NOT_INSPECTED = null;

export const seedSetupTrust = async (): Promise<void> => {
  if ((await getSetting(tauriDatabase, SETTING_REPO_SETUP_SEEDED)) !== null) {
    return;
  }
  const projects = await listTrustProjects();
  const inspections = await Promise.all(
    projects.map((project) =>
      inspectRepoTrust({ path: project.rootPath }).catch(() => NOT_INSPECTED),
    ),
  );
  const repoKeys = new Set(
    inspections.flatMap((inspection) =>
      inspection === null || inspection.state !== 'none' ? [] : [inspection.repoKey],
    ),
  );
  if (repoKeys.size > 0) {
    await saveTrustEntries({
      change: ({ entries }) => [
        ...entries,
        ...[...repoKeys]
          .filter((repoKey) => !entries.some((entry) => entry.repoKey === repoKey))
          .map((repoKey) => ({ repoKey, digest: SETUP_DIGEST, isTrusted: true })),
      ],
    });
  }
  if (inspections.some((inspection) => inspection === NOT_INSPECTED)) {
    return;
  }
  await setSetting(tauriDatabase, SETTING_REPO_SETUP_SEEDED, '1');
};
