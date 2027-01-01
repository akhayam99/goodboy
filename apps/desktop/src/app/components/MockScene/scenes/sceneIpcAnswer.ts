import type { mockIPC } from '@tauri-apps/api/mocks';
import { FIRST_COMMIT_PLAN } from './nogit/firstCommitSeed';
import { LINEAR_PICKER_ANSWERS } from './linearPickerAnswers';

export type IpcHandler = Parameters<typeof mockIPC>[0];

const EMPTY_ANSWERS: Readonly<Record<string, () => unknown>> = {
  detect_editors: () => [],
  detect_browsers: () => [],
  find_code_folders: () => ({ lookedIn: [], cut: null, folders: [] }),
  db_select: () => [],
  db_execute: () => ({ rowsAffected: 0 }),
  budget_rule_list: () => [],
  workflow_list: () => [],
  workspaces_with_unread: () => [],
  browser_session_close: () => ({ closed: 0, failed: [] }),
  browser_session_tab_rows_delete: () => 0,
  browser_stale_tab_sessions: () => [],
  browser_tab_rows_list: () => [],
  browser_workspace_tab_rows_list: () => [],
  browser_visits_list: () => [],
  worktree_carry_candidates: () => [],
  cleanup_scan: () => ({ offered: [], kept: [] }),
  overlap_read: () => [],
  file_versions_folder_presence: () => 'present',
  folder_git_probe: () => ({
    path: '/mock/Documents/acme-notes',
    state: 'none',
    rootPath: null,
    branch: null,
    commitCount: 0,
    remoteUrl: null,
    hasRemoteBranch: false,
  }),
  folder_git_publish_plan: () => FIRST_COMMIT_PLAN,
  worktree_place: () => ({ path: null, isThere: true, hasLostMark: false, defaultPath: null }),
  worktree_setup_proposal: () => null,
  worktree_deps_check: () => ({
    state: 'not-applicable',
    command: null,
    source: null,
    folder: null,
    isFolderLink: false,
    outside: [],
  }),
  file_versions_folder_size: () => ({
    folderPath: '/mock/Documents/acme-notes',
    isReady: true,
    fileCount: 86,
    keptBytes: 42 * 1024 * 1024,
    versionBytes: 18 * 1024 * 1024,
    versionCount: 12,
    capBytes: 1024 * 1024 * 1024,
  }),
  ...LINEAR_PICKER_ANSWERS,
};

type Params = {
  readonly handler: IpcHandler;
};

export const sceneIpcAnswer =
  ({ handler }: Params): IpcHandler =>
  (cmd, payload) => {
    const answer = handler(cmd, payload);
    if (answer === null || answer === undefined) {
      return EMPTY_ANSWERS[cmd]?.() ?? answer;
    }
    return answer;
  };
