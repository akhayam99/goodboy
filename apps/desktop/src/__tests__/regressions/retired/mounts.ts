import { NAMES } from '../../../shared/utils/names';
import type { RetiredName } from '../RetiredName';

export const RETIRED: ReadonlyArray<RetiredName> = [
  {
    id: 'connect-a-repo-or-folder',
    pattern: /\bConnect a repo or folder\b/,
    use: NAMES.chooseAFolder,
  },
  {
    id: 'mount-a-folder',
    pattern: /\bMount a folder\b/i,
    use: NAMES.mountAProject,
  },
];
