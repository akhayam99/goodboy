import type { ArtifactKind, WorktreeRemovalReason } from '@goodboy/types';
import { countNoun } from '../../shared/utils/countNoun';
import { ANOTHER_REPOSITORY_REASON } from '../worktree/anotherRepositoryReason';
import { PLACE_AWAY_REASON } from '../worktree/placeAwayReason';
import { USED_BY_PROJECT_REASON } from '../worktree/usedByProjectReason';
import { COMMITS_ON_NO_BRANCH_REASON } from '../worktree/commitsOnNoBranchReason';
import { IGNORED_FILES_REASON } from '../worktree/ignoredFilesReason';
import type {
  StorageFolder,
  StorageFolderStatus,
  StorageFolderWhy,
} from '../../store/slices/storage/types';
import { isOfAnotherRepository } from './isOfAnotherRepository';
import { isPlaceAway } from './isPlaceAway';
import { isUsedByProject } from './isUsedByProject';
import { computerWord } from '../../shared/platform/computerWord';

const WHY_LABEL = {
  'active-session': 'Session in progress',
  'archived-session': 'Archived session',
  'deleted-session': 'Deleted session',
  'no-session': 'No session found',
  'kept-by-goodboy': 'Kept by Goodboy',
} as const satisfies Record<StorageFolderWhy, string>;

type FolderParams = {
  readonly folder: StorageFolder;
};

export const folderWhyLine = ({ folder }: FolderParams): string => {
  const why = WHY_LABEL[folder.why];
  const goal = folder.sessionGoal?.trim() ?? '';
  return goal === '' ? why : `${why} · ${goal}`;
};

type CountParams = {
  readonly count: number;
};

const filesNotCommitted = ({ count }: CountParams): string =>
  count === 1 ? '1 file not committed' : `${count} files not committed`;

export const ignoredOnlyLabel = ({ folder }: FolderParams): string | null => {
  const ignored = folder.facts?.ignoredFiles ?? 0;
  if (ignored === 0 || (folder.facts?.changedFiles ?? 0) > 0) {
    return null;
  }
  return countNoun({ count: ignored, one: 'ignored file' });
};

type StatusParams = FolderParams & {
  readonly status: StorageFolderStatus;
  readonly liveTerminals: number;
};

export const folderStatusLabel = ({ folder, status, liveTerminals }: StatusParams): string => {
  if (isPlaceAway({ folder })) {
    return "Folder isn't there now";
  }
  switch (status) {
    case 'in-use':
      return 'In use';
    case 'checking':
      return 'Checking this folder';
    case 'safe':
      return 'Safe to remove';
    case 'terminal-open':
      return liveTerminals === 1
        ? 'A terminal is open here'
        : `${liveTerminals} terminals open here`;
    case 'dirty': {
      const ignored = ignoredOnlyLabel({ folder });
      return ignored === null
        ? filesNotCommitted({ count: Math.max(1, folder.facts?.changedFiles ?? 1) })
        : `${ignored} only here`;
    }
    case 'writing':
      return 'An agent is writing here';
    case 'operation':
      return 'A git operation is in progress';
    case 'not-tracked':
      return isOfAnotherRepository({ folder })
        ? 'May belong to another repository'
        : "Git doesn't track this folder";
    case 'unavailable':
      return isUsedByProject({ folder })
        ? 'A project uses this folder'
        : "Couldn't check this folder";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
};

export const localCommitsNote = ({ folder }: FolderParams): string | null => {
  const count = folder.facts?.localOnlyCommits ?? 0;
  if (count === 0) {
    return null;
  }
  const branch = folder.branch === '' ? 'the branch' : folder.branch;
  const commits = count === 1 ? '1 commit' : `${count} commits`;
  return `${commits} only on this ${computerWord()}, they stay on ${branch}`;
};

export const ARTIFACT_KIND_LABEL = {
  plan: 'Plan',
  report: 'Report',
  wireframe: 'Wireframe',
} as const satisfies Record<ArtifactKind, string>;

const REASON_COPY: ReadonlyArray<readonly [WorktreeRemovalReason, string]> = [
  ['writer-lease-held', 'an agent is writing there'],
  ['used-by-project', USED_BY_PROJECT_REASON],
  ['operation-in-progress', 'a git operation is in progress'],
  ['unmerged-conflicts', 'it has unresolved conflicts'],
  ['staged-changes', 'it has changes not committed'],
  ['unstaged-changes', 'it has changes not committed'],
  ['untracked-files', 'it has changes not committed'],
  ['ignored-files', IGNORED_FILES_REASON],
  ['commits-on-no-branch', COMMITS_ON_NO_BRANCH_REASON],
  ['different-repository', ANOTHER_REPOSITORY_REASON],
  ['place-away', PLACE_AWAY_REASON],
  ['not-registered', "git doesn't track it"],
  ['locked', 'git locked it'],
  ['status-unavailable', "its git status couldn't be read"],
];

type ReasonsParams = {
  readonly reasons: ReadonlyArray<WorktreeRemovalReason>;
  readonly message: string | null;
};

export const keptReasonPhrase = ({ reasons, message }: ReasonsParams): string => {
  const match = REASON_COPY.find(([reason]) => reasons.includes(reason));
  if (match !== undefined) {
    return match[1];
  }
  return message ?? 'it changed while the cleanup ran';
};
