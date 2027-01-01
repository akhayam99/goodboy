export type FirstCommitEntryKind =
  'included' | 'dependencies' | 'output' | 'secret' | 'system' | 'goodboy' | 'repository';

export type FirstCommitEntry = Readonly<{
  key: string;
  kind: FirstCommitEntryKind;
  files: number;
  sample: ReadonlyArray<string>;
  isLeftOut: boolean;
  canToggle: boolean;
  isChanged: boolean;
  ignore: ReadonlyArray<string>;
}>;

export type FirstCommitStart = 'no_git' | 'no_commits' | 'changes';

export type FirstCommitAuthor = Readonly<{
  name: string;
  email: string;
  isFallback: boolean;
}>;

export type FirstCommitPlan = Readonly<{
  rootPath: string;
  start: FirstCommitStart;
  branch: string;
  author: FirstCommitAuthor;
  entries: ReadonlyArray<FirstCommitEntry>;
  hasIgnoreFile: boolean;
  secretsInHistory: ReadonlyArray<string>;
  nested: ReadonlyArray<string>;
}>;

export type FirstCommit = Readonly<{
  rootPath: string;
  branch: string;
  commit: string;
  files: number;
}>;

export type FolderGitProbeState = 'none' | 'empty' | 'tracked' | 'above';

export type FolderGitProbe = Readonly<{
  path: string;
  state: FolderGitProbeState;
  rootPath: string | null;
  branch: string | null;
  commitCount: number;
  remoteUrl: string | null;
  hasRemoteBranch: boolean;
}>;
