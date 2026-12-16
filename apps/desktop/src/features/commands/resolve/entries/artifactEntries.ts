import type { ArtifactKind } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

const KIND_WORDS: Readonly<Record<ArtifactKind, string>> = {
  plan: 'plan',
  report: 'report',
  wireframe: 'wireframe',
};

export const artifactEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      (state.sessionArtifacts[session.id] ?? [])
        .filter((artifact) => artifact.status !== 'discarded')
        .map((artifact): IndexEntry => ({
          value: artifact.id,
          label: artifact.title,
          secondary: [KIND_WORDS[artifact.kind], session.goal],
          detail: `${KIND_WORDS[artifact.kind]} · ${session.goal}`,
          sessionId: session.id,
          projectId: null,
          activityAt: activityOf({ iso: artifact.updatedAt }),
          isLive: artifact.status === 'active',
        })),
    );
