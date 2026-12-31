import { DEPENDENCY_FILES, projectIdOfPlace } from '@goodboy/core/auto';
import { brandId, type ProviderRunId, type SessionId } from '@goodboy/types';
import { baseNameOf } from '@goodboy/types/helpers';
import { textChangesOf } from '../../../../features/file-versions/textChangesOf';
import type { GetFn } from '../../../slice-types';
import { projectById } from '../../../slices/projects/projectIndex';
import type { PlaceChange, ReadRunChangesParams, RunChanges } from '../mount/placePorts';
import { netFolderChangesOf, type NetFolderChange } from './netFolderChangesOf';
import { savedFilePatchOf } from './savedFilePatchOf';

const READ_AT_ONCE = 25;

type Params = ReadRunChangesParams & Readonly<{ get: GetFn }>;

type FileParams = Readonly<{
  get: GetFn;
  sessionId: SessionId;
  folderPath: string;
  file: NetFolderChange;
}>;

type SideParams = FileParams & Readonly<{ side: 'before' | 'after' }>;

type SideText = Readonly<{ isKnown: boolean; text: string | null }>;

type CountedFile = Readonly<{ file: PlaceChange; patch: string | null }>;

const sideTextOf = async ({
  get,
  sessionId,
  folderPath,
  file,
  side,
}: SideParams): Promise<SideText> => {
  if (file.change === (side === 'before' ? 'added' : 'deleted')) {
    return { isKnown: true, text: null };
  }
  try {
    const read = await get().readFolderVersion({
      sessionId,
      folderPath,
      runId: side === 'before' ? file.firstRunId : file.lastRunId,
      relativePath: file.path,
      side,
    });
    return { isKnown: read.kind === 'text' && read.text !== null, text: read.text };
  } catch {
    return { isKnown: false, text: null };
  }
};

const countedFileOf = async ({
  get,
  sessionId,
  folderPath,
  file,
}: FileParams): Promise<CountedFile> => {
  const { path, change, lastRunId: runId } = file;
  const common = { get, sessionId, folderPath, file };
  const [before, after] = await Promise.all([
    sideTextOf({ ...common, side: 'before' }),
    sideTextOf({ ...common, side: 'after' }),
  ]);
  if (!before.isKnown || !after.isKnown) {
    return { file: { path, change, runId }, patch: null };
  }
  const { additions, deletions } = textChangesOf({ before: before.text, after: after.text });
  return {
    file: { path, change, runId, added: additions, removed: deletions },
    patch: DEPENDENCY_FILES.includes(baseNameOf({ path }))
      ? savedFilePatchOf({ path, before: before.text, after: after.text })
      : null,
  };
};

export const readRunChanges = async ({
  get,
  sessionId,
  placeId,
  runIds,
}: Params): Promise<RunChanges> => {
  const projectId = projectIdOfPlace({ placeId });
  if (projectId === null) {
    return { kind: 'unsaved' };
  }
  const reads = await Promise.all(
    runIds.map((runId) =>
      get().readFolderTurnOfRun({
        projectId,
        sessionId,
        runId: brandId<ProviderRunId>({ value: runId }),
      }),
    ),
  );
  if (reads.some((read) => read.kind === 'unsaved')) {
    return { kind: 'unsaved' };
  }
  const turns = reads.flatMap((read) => (read.kind === 'saved' ? [read.turn] : []));
  const files = netFolderChangesOf({ turns });
  const folderPath = turns[0]?.folderPath ?? projectById(get().projects, projectId)?.rootPath;
  if (folderPath === undefined) {
    return { kind: 'unsaved' };
  }
  const counted: CountedFile[] = [];
  for (let start = 0; start < files.length; start += READ_AT_ONCE) {
    const batch = files.slice(start, start + READ_AT_ONCE);
    counted.push(
      ...(await Promise.all(
        batch.map((file) => countedFileOf({ get, sessionId, folderPath, file })),
      )),
    );
  }
  const patches = counted.flatMap(({ patch }) => (patch === null ? [] : [patch]));
  return {
    kind: 'saved',
    files: counted.map(({ file }) => file),
    patch: patches.length === 0 ? null : patches.join('\n'),
  };
};
