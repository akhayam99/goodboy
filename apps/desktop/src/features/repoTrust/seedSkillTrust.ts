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

type Inspected = {
  readonly inspections: ReadonlyArray<RepoInspection>;
  readonly hasFailed: boolean;
};

const inspectAll = async ({ paths }: Params): Promise<Inspected> => {
  const settled: PromiseSettledResult<RepoInspection>[] = [];
  for (let from = 0; from < paths.length; from += AT_ONCE) {
    settled.push(
      ...(await Promise.allSettled(
        paths
          .slice(from, from + AT_ONCE)
          .flatMap((path) => [
            inspectRepoTrust({ path }),
            inspectRepoTrust({ path, isNewFolder: true }),
          ]),
      )),
    );
  }
  return {
    inspections: settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])),
    hasFailed: settled.some((result) => result.status === 'rejected'),
  };
};

export const seedSkillTrust = async (): Promise<void> => {
  if ((await getSetting(tauriDatabase, SETTING_REPO_SKILLS_SEEDED)) !== null) {
    return;
  }
  const { inspections, hasFailed } = await inspectAll({ paths: await listTrustPaths() });
  const hasNews = inspections.some(
    (inspection) => inspection.digest !== inspection.digestBeforeSkills,
  );
  if (hasNews) {
    await saveTrustEntries({ change: ({ entries }) => carriedTrustOf({ entries, inspections }) });
  }
  if (hasFailed) {
    return;
  }
  await setSetting(tauriDatabase, SETTING_REPO_SKILLS_SEEDED, '1');
};
