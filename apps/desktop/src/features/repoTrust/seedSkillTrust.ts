import { getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { carriedTrustOf } from './carriedTrustOf';
import { inspectRepoTrust } from './inspectRepoTrust';
import { listTrustPaths } from './listTrustPaths';
import { SETTING_REPO_SKILLS_SEEDED } from './repoTrustKeys';
import { saveTrustEntries } from './saveTrustEntries';
import type { RepoInspection } from './types';

const AT_ONCE = 4;

type Params = {
  readonly paths: ReadonlyArray<string>;
};

const inspectAll = async ({ paths }: Params): Promise<ReadonlyArray<RepoInspection>> => {
  const inspections: RepoInspection[] = [];
  for (let from = 0; from < paths.length; from += AT_ONCE) {
    const settled = await Promise.allSettled(
      paths.slice(from, from + AT_ONCE).map((path) => inspectRepoTrust({ path })),
    );
    inspections.push(
      ...settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])),
    );
  }
  return inspections;
};

export const seedSkillTrust = async (): Promise<void> => {
  if ((await getSetting(tauriDatabase, SETTING_REPO_SKILLS_SEEDED)) !== null) {
    return;
  }
  const inspections = await inspectAll({ paths: await listTrustPaths() });
  const hasNews = inspections.some(
    (inspection) => inspection.digest !== inspection.digestBeforeSkills,
  );
  if (hasNews) {
    await saveTrustEntries({ change: ({ entries }) => carriedTrustOf({ entries, inspections }) });
  }
  await setSetting(tauriDatabase, SETTING_REPO_SKILLS_SEEDED, '1');
};
