import { WorktreeScene, type WorktreeSceneConfig } from './c04WorktreeScene';

const SESSION_ROWS: WorktreeSceneConfig = {
  variant: 'github',
  level: 'session',
  gitState: 'behind',
  hasMoreProjects: true,
};
const PR_BEHIND: WorktreeSceneConfig = {
  variant: 'merge-blocked',
  level: 'worktree',
  tab: 'pr',
  gitState: 'behind',
};
const PR_DRAFT: WorktreeSceneConfig = { variant: 'draft', level: 'worktree', tab: 'pr' };
const NO_PR: WorktreeSceneConfig = { variant: 'none', level: 'worktree', tab: 'pr' };
const FILES: WorktreeSceneConfig = { variant: 'github', level: 'worktree', tab: 'files' };
const FILES_ALL: WorktreeSceneConfig = {
  variant: 'github',
  level: 'worktree',
  tab: 'files',
  filesMode: 'all',
};

const REBASING_PAGE: WorktreeSceneConfig = {
  variant: 'github',
  level: 'worktree',
  tab: 'pr',
  gitState: 'rebasing',
};

export const U25_C04_WORKTREE_SCENES = {
  'c04-session-worktrees': () => <WorktreeScene config={SESSION_ROWS} />,
  'c04-worktree-pr-behind': () => <WorktreeScene config={PR_BEHIND} />,
  'c04-worktree-pr-draft': () => <WorktreeScene config={PR_DRAFT} />,
  'c04-worktree-no-pr': () => <WorktreeScene config={NO_PR} />,
  'c04-worktree-files': () => <WorktreeScene config={FILES} />,
  'changes-files-all': () => <WorktreeScene config={FILES_ALL} />,
  'c04-worktree-rebasing-page': () => <WorktreeScene config={REBASING_PAGE} />,
};
