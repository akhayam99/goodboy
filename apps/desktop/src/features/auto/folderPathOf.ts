import type { AutoDelegation } from '@goodboy/db';

const FOLDER_ROLES: ReadonlySet<string> = new Set([
  'implementer',
  'tester',
  'docs',
  'ci-fixer',
  'git',
]);

type Params = {
  readonly delegation: Pick<AutoDelegation, 'role' | 'target'>;
};

export const folderPathOf = ({ delegation }: Params): string | null => {
  const path = delegation.target['worktreePath'];
  return FOLDER_ROLES.has(delegation.role) && typeof path === 'string' && path !== '' ? path : null;
};
