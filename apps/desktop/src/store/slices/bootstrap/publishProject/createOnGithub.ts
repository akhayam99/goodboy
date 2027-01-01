import { createGithubRepo } from '@goodboy/core/github';
import { tauriGhRunner } from '../../../../features/integrations/github/github';
import type { PublishRemote } from './publishTypes';

type Params = {
  readonly remote: Extract<PublishRemote, { kind: 'github' }>;
};

export const createOnGithub = async ({ remote }: Params): Promise<string> => {
  const created = await createGithubRepo({
    runner: tauriGhRunner,
    name: remote.name,
    owner: remote.owner,
    visibility: remote.visibility,
  });
  switch (created.kind) {
    case 'ok':
      return created.repo.url;
    case 'invalid-name':
      throw new Error(created.reason);
    case 'unauthenticated':
      throw new Error('GitHub did not accept the sign in. Connect GitHub again.');
    case 'mismatch':
      throw new Error(
        `GitHub created ${created.actual.nameWithOwner} instead of ${created.expected.nameWithOwner}. It exists at ${created.actual.url} and was not removed.`,
      );
    case 'unverified':
    case 'failed':
      throw new Error(created.message);
    default: {
      const unreachable: never = created;
      return unreachable;
    }
  }
};
