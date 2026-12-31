import type { InvokeArgs } from '@tauri-apps/api/core';
import type { CodeFolderSearch, FolderGitProbe, GitRepoCheck } from '@goodboy/types';
import { sceneClock } from '../../sceneClock';

const HOME = '/mock';
const CODE_FOLDER = `${HOME}/Code`;
const WORK_FOLDER = `${HOME}/work`;
const HARBORLINE_FOLDER = `${CODE_FOLDER}/harborline`;
const PICKER_MS = 300;

type RepoParams = {
  readonly name: string;
  readonly branch: string;
};

const HARBORLINE_REPOS: ReadonlyArray<RepoParams> = [
  { name: 'payments-api', branch: 'main' },
  { name: 'ledger-core', branch: 'main' },
  { name: 'notify-relay', branch: 'develop' },
];

type PathParams = {
  readonly path: string;
};

const clock = sceneClock({ anchor: '2026-10-17T09:00:00.000Z' });

type FoundParams = {
  readonly folder: string;
  readonly names: ReadonlyArray<string>;
  readonly at: string;
};

const foundAt = ({ folder, names, at }: FoundParams): CodeFolderSearch['folders'][number] => ({
  path: folder,
  lastUsedAt: clock.ms({ at }),
  repositories: names.map((name) => ({
    name,
    path: folder.endsWith(`/${name}`) ? folder : `${folder}/${name}`,
    lastUsedAt: clock.ms({ at }),
  })),
});

export const SCENE_CODE_FOLDERS: CodeFolderSearch = {
  lookedIn: [CODE_FOLDER, WORK_FOLDER],
  cut: null,
  folders: [
    foundAt({
      folder: HARBORLINE_FOLDER,
      names: ['payments-api', 'ledger-core', 'notify-relay'],
      at: '2026-10-17T07:00:00.000Z',
    }),
    foundAt({
      folder: `${CODE_FOLDER}/acme-web`,
      names: ['acme-web'],
      at: '2026-10-16T08:00:00.000Z',
    }),
    foundAt({
      folder: `${WORK_FOLDER}/cascadia`,
      names: ['atlas', 'gateway', 'ingest', 'console'],
      at: '2026-09-26T08:00:00.000Z',
    }),
  ],
};

export const SCENE_MANY_CODE_FOLDERS: CodeFolderSearch = {
  ...SCENE_CODE_FOLDERS,
  cut: 'folders',
  folders: [
    ...SCENE_CODE_FOLDERS.folders,
    ...['invoice-worker', 'ledger-export', 'payout-tools', 'retry-lab'].map((name) =>
      foundAt({
        folder: `${CODE_FOLDER}/${name}`,
        names: [name],
        at: '2026-08-02T08:00:00.000Z',
      }),
    ),
  ],
};

export const SCENE_NO_CODE_FOLDERS: CodeFolderSearch = { lookedIn: [], cut: null, folders: [] };

const isDirectlyUnderHome = ({ path }: PathParams): boolean =>
  path.startsWith(`${HOME}/`) && !path.slice(HOME.length + 1).includes('/');

const REPO_PARENTS: ReadonlyArray<string> = [HARBORLINE_FOLDER, CODE_FOLDER];

const missingAt = ({ path }: PathParams): GitRepoCheck => ({
  isRepo: false,
  rootPath: null,
  resolvedPath: null,
  defaultBranch: null,
  error: `path does not exist: ${path}`,
  errorKind: 'not_found',
});

const repoCheckOf = ({ path }: PathParams): GitRepoCheck => {
  const found = SCENE_MANY_CODE_FOLDERS.folders
    .flatMap((folder) => folder.repositories)
    .find((entry) => entry.path === path);
  const repo =
    HARBORLINE_REPOS.find((entry) => `${HARBORLINE_FOLDER}/${entry.name}` === path) ??
    (found === undefined ? undefined : { name: found.name, branch: 'main' });
  if (repo === undefined) {
    if (!REPO_PARENTS.includes(path) && isDirectlyUnderHome({ path })) {
      return missingAt({ path });
    }
    return {
      isRepo: false,
      rootPath: null,
      resolvedPath: path,
      defaultBranch: null,
      error: 'not a git repository',
      errorKind: 'not_a_repository',
    };
  }
  return {
    isRepo: true,
    rootPath: path,
    resolvedPath: path,
    defaultBranch: repo.branch,
    error: null,
    errorKind: null,
  };
};

type PayloadParams = {
  readonly payload: InvokeArgs | undefined;
};

type FieldParams = PayloadParams & {
  readonly field: string;
};

const fieldOf = ({ payload, field }: FieldParams): unknown => {
  if (payload === undefined || Array.isArray(payload) || payload instanceof ArrayBuffer) {
    return undefined;
  }
  if (payload instanceof Uint8Array) {
    return undefined;
  }
  return payload[field];
};

const pathOf = ({ payload }: PayloadParams): string => {
  const path = fieldOf({ payload, field: 'path' });
  return typeof path === 'string' ? path : '';
};

type ProbeParams = {
  readonly path: string;
};

const onlineProbeOf = ({ path }: ProbeParams): FolderGitProbe => ({
  path,
  state: 'tracked',
  rootPath: path,
  branch: 'main',
  commitCount: 128,
  remoteUrl: null,
  hasRemoteBranch: true,
});

const COMMITTED = { rowsAffected: 1, rows: [] };

const statementsOf = ({ payload }: PayloadParams): ReadonlyArray<unknown> => {
  const statements = fieldOf({ payload, field: 'statements' });
  return Array.isArray(statements) ? statements : [];
};

type AnswerParams = PayloadParams & {
  readonly command: string;
};

export const setupSceneAnswer = ({ command, payload }: AnswerParams): unknown => {
  switch (command) {
    case 'plugin:dialog|open':
      return new Promise((resolve) => {
        window.setTimeout(() => resolve(HARBORLINE_FOLDER), PICKER_MS);
      });
    case 'plugin:path|resolve_directory':
      return HOME;
    case 'find_code_folders':
      return SCENE_CODE_FOLDERS;
    case 'validate_git_repo':
      return repoCheckOf({ path: pathOf({ payload }) });
    case 'scan_child_repos':
      return REPO_PARENTS.includes(pathOf({ payload }))
        ? HARBORLINE_REPOS.map((repo) => ({
            name: repo.name,
            path: `${HARBORLINE_FOLDER}/${repo.name}`,
            defaultBranch: repo.branch,
          }))
        : [];
    case 'folder_git_probe':
      return onlineProbeOf({ path: pathOf({ payload }) });
    case 'repo_identity':
      return { rootCommits: [], remoteUrl: null };
    case 'db_transaction':
      return { status: 'committed', results: statementsOf({ payload }).map(() => COMMITTED) };
    default:
      return null;
  }
};
