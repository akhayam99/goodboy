import type { AutoArtifactLedgerRow } from '@goodboy/db';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import type { DirectorStore } from './directorTypes';
import { patchAutoView } from './patchAutoView';

type Params = {
  readonly store: DirectorStore;
  readonly patch: Partial<AutoArtifactLedgerRow['artifact']>;
};

export const patchStoryPlan = ({ store, patch }: Params): void =>
  patchAutoView({
    store,
    sessionId: STORY_SESSION_ID,
    patch: ({ view }) => ({
      ...view,
      artifacts: view.artifacts.map((row) => ({
        ...row,
        artifact: { ...row.artifact, ...patch },
      })),
    }),
  });
