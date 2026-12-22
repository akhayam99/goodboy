import { lookupPullRequest } from '@goodboy/core/github';
import { findWorkspacePullRequestLink } from '@goodboy/db/mount-pr-link';
import { brandId, type VoiceWatchRecord, type WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { prReadOf } from '../../commands/answers/prReadOf';
import { tauriGhRunner } from '../../integrations/github/github';
import { pullRequestRefOfId } from './pullRequestRefOfId';
import type { PullRequestSnapshot } from './readers/pullRequestSnapshotOf';

type Params = {
  readonly watch: VoiceWatchRecord;
};

export const awayPullRequestSnapshotOf = async ({
  watch,
}: Params): Promise<PullRequestSnapshot | null> => {
  const ref = pullRequestRefOfId({ id: watch.condition.ref.id });
  if (ref === null) {
    return null;
  }
  try {
    const found = await findWorkspacePullRequestLink({
      db: tauriDatabase,
      workspaceId: watch.workspaceId,
      repo: ref.repo,
      prNumber: ref.number,
    });
    if (found === null) {
      return null;
    }
    const { projectId, link } = found;
    const looked = await lookupPullRequest({
      runner: tauriGhRunner,
      repo: link.repoSlug,
      number: ref.number,
      opts: {
        workspaceId: brandId<WorkspaceId>({ value: watch.workspaceId }),
        ...(projectId === null ? {} : { projectId }),
      },
    });
    return looked.kind === 'found'
      ? {
          read: prReadOf({ pr: looked.pr, runs: null, fetchedAt: Date.now() }),
          headSha: looked.pr.headSha ?? null,
        }
      : null;
  } catch (error: unknown) {
    console.warn(`a watch couldn't read its pull request: ${formatError(error)}`);
    return null;
  }
};
