import type { FolderPurpose } from '@goodboy/types';
import { changesCountLabelOf } from '../../../file-versions/changesCountLabelOf';
import type { TurnChangesSummary } from '../../../file-versions/turnChanges';

type Params = Readonly<{
  purpose: FolderPurpose | null;
  counts: TurnChangesSummary | undefined;
}>;

export type FolderCardCopy = Readonly<{
  how: string;
  changes: string;
}>;

const HOW =
  'Agents write in the folder itself, one session at a time. Files are saved before each reply, so any turn can be restored.';

const READ_ONLY = 'Word, PDF, Pages, Keynote, Numbers and Excel files are read only.';

export const folderCardCopyOf = ({ purpose, counts }: Params): FolderCardCopy => ({
  how: purpose === 'documents' ? `${HOW} ${READ_ONLY}` : HOW,
  changes: (counts === undefined ? null : changesCountLabelOf({ counts })) ?? 'No changes yet',
});
