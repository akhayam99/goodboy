import { getSetting, listProjectsForWorkspace, listWorkspaces, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { inspectRepoTrust } from './inspectRepoTrust';
import { SETTING_REPO_TRUST_NOTICE, SETTING_REPO_TRUST_SEEDED } from './repoTrustKeys';
import { saveTrustEntries } from './saveTrustEntries';
import type { TrustEntry } from './types';

const NOT_INSPECTED = null;

export const seedRepoTrust = async (): Promise<number> => {
  if ((await getSetting(tauriDatabase, SETTING_REPO_TRUST_SEEDED)) !== null) {
    return 0;
  }
  const workspaces = await listWorkspaces({ db: tauriDatabase });
  const projects = (
    await Promise.all(
      workspaces.map((workspace) =>
        listProjectsForWorkspace({ db: tauriDatabase, workspaceId: workspace.id }),
      ),
    )
  ).flat();
  const inspections = await Promise.all(
    projects
      .filter((project) => project.kind === 'repo')
      .map((project) => inspectRepoTrust({ path: project.rootPath }).catch(() => NOT_INSPECTED)),
  );
  const seeded: ReadonlyArray<TrustEntry> = inspections.flatMap((inspection) =>
    inspection === null || inspection.digest === null || inspection.state !== 'ask'
      ? []
      : [{ repoKey: inspection.repoKey, digest: inspection.digest, isTrusted: true }],
  );
  if (seeded.length > 0) {
    await saveTrustEntries({
      change: ({ entries }) => [
        ...entries.filter(
          (entry) =>
            !seeded.some((next) => next.repoKey === entry.repoKey && next.digest === entry.digest),
        ),
        ...seeded,
      ],
    });
    await setSetting(tauriDatabase, SETTING_REPO_TRUST_NOTICE, '1');
  }
  if (inspections.some((inspection) => inspection === NOT_INSPECTED)) {
    return seeded.length;
  }
  await setSetting(tauriDatabase, SETTING_REPO_TRUST_SEEDED, '1');
  return seeded.length;
};
