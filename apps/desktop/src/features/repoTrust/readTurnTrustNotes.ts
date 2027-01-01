import type { ProviderId } from '@goodboy/types';
import { folderNameOf } from '../../shared/utils/nativePath/folderNameOf';
import { heldElsewhereNoteOf } from './heldElsewhereNoteOf';
import { inspectRepoTrust } from './inspectRepoTrust';
import { repoTrustNoteOf } from './repoTrustNoteOf';
import type { RepoInspection } from './types';

const TEXT_IS_HELD_BACK: ReadonlyArray<ProviderId> = ['anthropic', 'codex', 'opencode'];

const READS_OTHER_FOLDERS: ProviderId = 'anthropic';

const ADDED_AGENT: ProviderId = 'acp';

const NOT_INSPECTED = null;

type PathParams = {
  readonly path: string;
};

type Params = {
  readonly provider: ProviderId;
  readonly workingDir: string;
  readonly otherFolders: ReadonlyArray<string>;
};

const inspect = ({ path }: PathParams): Promise<RepoInspection | null> =>
  inspectRepoTrust({ path }).catch(() => NOT_INSPECTED);

export const readTurnTrustNotes = async ({
  provider,
  workingDir,
  otherFolders,
}: Params): Promise<ReadonlyArray<string>> => {
  const others = provider === READS_OTHER_FOLDERS ? otherFolders : [];
  const paths = [...new Set(others)].filter((path) => path !== workingDir);
  const [own, inspections] = await Promise.all([
    inspect({ path: workingDir }),
    Promise.all(paths.map((path) => inspect({ path }))),
  ]);
  const folders = paths.flatMap((path, index) => {
    const inspection = inspections[index];
    return inspection == null ? [] : [{ path, inspection }];
  });
  const notes = [
    repoTrustNoteOf({
      inspection: own,
      folder: folderNameOf({ path: workingDir }),
      isTextHeldBack: TEXT_IS_HELD_BACK.includes(provider),
      isAddedAgent: provider === ADDED_AGENT,
    }),
    heldElsewhereNoteOf({ folders }),
  ];
  return notes.filter((note) => note !== null);
};
