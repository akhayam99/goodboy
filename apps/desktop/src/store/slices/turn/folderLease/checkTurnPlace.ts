import { getProjectById } from '@goodboy/db';
import type { Project, SessionId } from '@goodboy/types';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import { tauriDatabase } from '../../../../shared/lib/db';
import { isSamePlace } from '../../../../shared/utils/nativePath/isSamePlace';
import { TurnTargetGone } from '../ownFailure/TurnTargetGone';
import type { GetFn, SetFn } from '../types';
import { PlaceChanged } from './PlaceChanged';

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  sessionId: SessionId;
  folders: ReadonlyArray<Project>;
  isLeadChild: boolean;
  freeLease: () => Promise<void>;
}>;

type ChangedParams = Readonly<{
  before: Project;
  after: Project;
}>;

const isChanged = ({ before, after }: ChangedParams): boolean =>
  before.kind !== after.kind || !isSamePlace({ path: before.rootPath, other: after.rootPath });

export const checkTurnPlace = async ({
  set,
  get,
  sessionId,
  folders,
  isLeadChild,
  freeLease,
}: Params): Promise<void> => {
  const rows = await Promise.all(
    folders.map((folder) => getProjectById({ db: tauriDatabase, id: folder.id })),
  );
  const changed = folders.flatMap((before, index) => {
    const after = rows[index] ?? null;
    if (after === null) {
      throw new TurnTargetGone({
        message: `${before.name} is no longer in the workspace.`,
      });
    }
    return isChanged({ before, after }) ? [{ before, after }] : [];
  });
  if (changed.length === 0) {
    return;
  }
  await freeLease();
  set((state) => ({
    projects: state.projects.map(
      (project) => changed.find(({ after }) => after.id === project.id)?.after ?? project,
    ),
  }));
  const published = changed.find(({ after }) => after.kind === 'repo')?.after;
  if (isLeadChild) {
    const line =
      published === undefined ? undefined : folderPlaceCopy.nowOnBranches({ name: published.name });
    throw new TurnTargetGone({
      message: line ?? 'The folder of this turn moved while it waited.',
      ...(line !== undefined && { advice: line }),
    });
  }
  const first = folders[0];
  if (published !== undefined && published.id === first?.id) {
    await get().ensureProjectMounted({
      sessionId,
      projectId: published.id,
      reason: `${published.name} was published while this turn waited to write in it`,
    });
  }
  throw new PlaceChanged();
};
