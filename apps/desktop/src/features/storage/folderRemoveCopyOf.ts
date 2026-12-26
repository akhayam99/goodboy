import type { WorktreeRemovalMode } from '@goodboy/types';
import type { StorageFolder } from '../../store/slices/storage/types';
import { storageFolderLastChange } from '../../store/slices/storage/classifyStorageFolder';
import { countNoun } from '../../shared/utils/countNoun';
import { formatBytes } from '../../shared/utils/formatBytes';
import { formatAge } from '../../shared/utils/time/formatAge';

export type RemoveIntent = 'safe' | 'force' | 'untracked';

export type FolderRemoveCopy = {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly mode: WorktreeRemovalMode;
};

type FolderParams = {
  readonly folder: StorageFolder;
};

type CopyParams = FolderParams & {
  readonly intent: RemoveIntent;
};

const branchPhrase = ({ folder }: FolderParams): string =>
  folder.branch === '' ? 'The branch stays.' : `The branch ${folder.branch} stays.`;

type ChangedParams = {
  readonly count: number;
  readonly sample: string | null;
};

const changedPhrase = ({ count, sample }: ChangedParams): string => {
  if (sample === null) {
    return count === 1 ? "1 file isn't committed." : `${count} files aren't committed.`;
  }
  if (count === 1) {
    return `${sample} isn't committed.`;
  }
  return `${sample} and ${count - 1} more aren't committed.`;
};

const ignoredPhrase = ({ count, sample }: ChangedParams): string => {
  if (count === 1) {
    return `${sample ?? 'It'} is ignored by git and exists only here.`;
  }
  const names = sample === null ? 'They' : `${sample} and ${count - 1} more`;
  return `${names} are ignored by git and exist only here.`;
};

export const folderRemoveCopyOf = ({ folder, intent }: CopyParams): FolderRemoveCopy => {
  const size = folder.sizeBytes === null ? 'Its size' : formatBytes({ bytes: folder.sizeBytes });
  if (intent === 'force' && folder.facts?.verdict === 'unavailable') {
    return {
      title: "Remove anyway? This folder couldn't be checked.",
      description: `Changes and ignored files in it will be lost. ${branchPhrase({ folder })}`,
      confirmLabel: 'Remove folder',
      mode: 'confirmed',
    };
  }
  if (intent === 'force') {
    const ignored = folder.facts?.ignoredFiles ?? 0;
    const changed = Math.max(ignored > 0 ? 0 : 1, folder.facts?.changedFiles ?? 1);
    const files: ReadonlyArray<string> = [
      ...(changed > 0 ? [countNoun({ count: changed, one: 'changed file' })] : []),
      ...(ignored > 0 ? [countNoun({ count: ignored, one: 'ignored file' })] : []),
    ];
    const which: ReadonlyArray<string> = [
      ...(changed > 0
        ? [changedPhrase({ count: changed, sample: folder.facts?.changedSample ?? null })]
        : []),
      ...(ignored > 0
        ? [ignoredPhrase({ count: ignored, sample: folder.facts?.ignoredSample ?? null })]
        : []),
    ];
    return {
      title: `Remove anyway? ${files.join(' and ')} will be lost.`,
      description: [...which, branchPhrase({ folder })].join(' '),
      confirmLabel: 'Remove folder',
      mode: 'confirmed',
    };
  }
  if (intent === 'untracked') {
    const age = formatAge({ from: storageFolderLastChange({ folder }), now: Date.now() });
    return {
      title: "Remove this folder? Changes in it aren't checked.",
      description:
        age === ''
          ? `${size} goes away from disk.`
          : `${size}, last changed ${age}, goes away from disk.`,
      confirmLabel: 'Remove folder',
      mode: 'confirmed',
    };
  }
  return {
    title: 'Remove this folder?',
    description: `${size} goes away from disk. ${branchPhrase({ folder })}`,
    confirmLabel: 'Remove',
    mode: 'safe',
  };
};
