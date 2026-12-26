import type { AutoGrant, AutoGrantId } from '@goodboy/db';
import { brandId, type IsoDateTime, type ProviderId, type ProviderRunId } from '@goodboy/types';
import { storyPullRequestOf } from '../../scenes/story/storyPullRequestOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { DirectorStore } from './directorTypes';
import { finishStoryPart } from './finishStoryPart';
import { patchAutoView } from './patchAutoView';

type Params = {
  readonly store: DirectorStore;
  readonly at: IsoDateTime;
  readonly runId: ProviderRunId;
  readonly provider: ProviderId;
};

const GRANT_ID = brandId<AutoGrantId>({ value: 'demo-story-grant-pull-request' });

export const askStoryPullRequest = ({ store, at, runId, provider }: Params): void => {
  const pullRequest = storyPullRequestOf({ grantId: GRANT_ID });
  finishStoryPart({ store, at, part: 'scribe', runId, provider, verified: { pullRequest } });
  patchAutoView({
    store,
    sessionId: STORY_SESSION_ID,
    patch: ({ view }) => {
      const scribe = view.delegations.find((entry) => entry.role === 'scribe');
      const grant: AutoGrant = {
        id: GRANT_ID,
        treeId: view.tree.id,
        delegationId: scribe?.id ?? null,
        attemptId: null,
        textVersion: pullRequest.textVersion,
        kind: 'pull_request',
        subject: pullRequest.mountId,
        state: 'asked',
        isCurrent: true,
        answeredAt: null,
        createdAt: Date.parse(at),
      };
      return { ...view, grantAsks: [grant] };
    },
  });
};
