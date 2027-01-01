import type { SessionId } from '@goodboy/types';
import { isSamePlace } from '../../../../shared/utils/nativePath/isSamePlace';
import { historyCandidatesOf } from '../../project-mounts/inPlaceFoldersOf';
import type { GetFn } from '../types';
import { hasHadMountOf } from './hasHadMountOf';
import { PlaceChanged } from './PlaceChanged';

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
}>;

export const mountPublishedFolder = async ({ get, sessionId }: Params): Promise<void> => {
  const hasRepo = historyCandidatesOf({ state: get(), sessionId }).some(
    ({ kind }) => kind === 'repo',
  );
  if (!hasRepo || get().sessionProjectMounts[sessionId]?.length !== 0) {
    return;
  }
  await get().loadSessionFolderTurns({ sessionId });
  const last = get().sessionFolderTurns[sessionId]?.[0];
  if (last === undefined) {
    return;
  }
  const published = historyCandidatesOf({ state: get(), sessionId }).filter(
    (project) =>
      project.kind === 'repo' && isSamePlace({ path: project.rootPath, other: last.folderPath }),
  )[0];
  if (published === undefined || (await hasHadMountOf({ sessionId, projectId: published.id }))) {
    return;
  }
  await get().ensureProjectMounted({
    sessionId,
    projectId: published.id,
    reason: `${published.name} works on branches since this session wrote in it`,
  });
  throw new PlaceChanged();
};
