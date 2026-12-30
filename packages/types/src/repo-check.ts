export type GitRepoErrorKind =
  | 'not_found'
  | 'permission_denied'
  | 'not_a_directory'
  | 'not_a_repository'
  | 'wsl_folder'
  | 'network_folder'
  | 'other_account'
  | 'git_failed';

export type GitRepoCheck = Readonly<{
  isRepo: boolean;
  rootPath: string | null;
  resolvedPath: string | null;
  defaultBranch: string | null;
  error: string | null;
  errorKind: GitRepoErrorKind | null;
}>;

export type ChildRepo = Readonly<{
  name: string;
  path: string;
  defaultBranch: string | null;
}>;
