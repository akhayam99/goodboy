import { queryCallOf } from '../query-call/queryCallOf';
import {
  AUTO_JOBS,
  AUTO_MARKER_LINES,
  JOBS,
  markersOfJob,
  type AutoJobName,
  type AutoPermissionSet,
} from './jobs';
import { autoJobOf, type AutoDelegationRole } from './roles';
import { threadsNoteOf } from './threadsNoteOf';

export const AUTO_DEPENDENCIES_RULE =
  "The app installs this mount from its lockfile before you start, unless a fact line says that failed. If a check still reports missing dependencies, install them from the lockfile with the project's package manager in this mount, even if the task or the guidance says not to install: this line wins, and you write one note line saying so. Never link or copy node_modules or other files from another checkout, and never copy a .env. Commit with the repo's git hooks active: never pass --no-verify.";

const FOLDER_WRITE_LINE =
  "You change files only in the folder named below. It is the user's own folder and the only copy: every other folder is read only for you. Create a new app in the folder itself, not in a subfolder, and without git. Do not commit, switch or reset unless the user asks for it in this session, even if a line below speaks of a commit. If a check reports missing dependencies, install them from the lockfile with the project's package manager in this folder. Never link or copy node_modules or other files from another folder, and never copy a .env.";

const SET_LINES = {
  read: 'You read, search and run checks, and you change no file.',
  text: 'You read, search and run checks, and you change no file. The app publishes the text you mark.',
  write: `You change files only in the mount named below. It is already on its branch: commit there, never create or switch one. If the task needs another branch or a newer base, change nothing and return with \`needs="branch"\`. ${AUTO_DEPENDENCIES_RULE}`,
  history:
    'You run every history and branch command yourself in your shell: rebase, squash, reword, reset, cherry-pick, branch create, move and delete. You change commits and branches, never file contents. Never switch the folder to another branch: the Lead opens a folder for it. The app does what git cannot do from here: push, force push, retarget, close and remote branch delete, through the marked actions of your expected output.',
} as const satisfies Readonly<Record<AutoPermissionSet, string>>;

const SET_MENU = {
  read: 'read: read, search, run checks',
  text: 'text: read, plus the text the app publishes (pull request, comments, replies)',
  write: 'write: read, plus edit, commit',
  history:
    'history: read, plus git history and branch commands, and marked actions for retarget, close and remote branch delete',
} as const satisfies Readonly<Record<AutoPermissionSet, string>>;

const SET_NEVER_LINES = {
  read: '',
  text: ' Never run gh to write, edit files, commit, git push or merge.',
  write: '',
  history:
    " Never run git push, gh pr edit or gh api to write: the app pushes your commits when the Lead asked for it, with a backup and the user's confirmation for a force push.",
} as const satisfies Readonly<Record<AutoPermissionSet, string>>;

type SystemParams = {
  readonly isWindows: boolean;
};

const readRunsOf = ({ isWindows }: SystemParams): string =>
  `git reads (log, diff, show, status, blame, grep, ls-files, rev-parse, fetch), gh reads (pr, issue, run, repo), the project checks (test, lint, typecheck, build) and \`${queryCallOf({ isWindows })}\` reads. Read a pull request, its checks and its review threads with \`query github pr\`, \`pr-checks\` and \`pr-comments\`, never with \`gh api graphql\``;

const setRunsOf = ({ isWindows }: SystemParams): Readonly<Record<AutoPermissionSet, string>> => ({
  read: `You can run: ${readRunsOf({ isWindows })}.`,
  text: `You can run: ${readRunsOf({ isWindows })}.`,
  write: `You can run: ${readRunsOf({ isWindows })}, plus \`git add\` and \`git commit\`. You never run \`git push\`: to hand a push over, commit, then say in your report which branch should be pushed and the app pushes it after its checks.`,
  history: `You can run: ${readRunsOf({ isWindows })}, plus every history and branch command. You never run \`git push\`: to hand a push over, finish the history, then say in your report which branch should be pushed, or write the marked action.`,
});

const folderRunsOf = ({ isWindows }: SystemParams): string =>
  `You can run: ${readRunsOf({ isWindows })}. There is no branch and no pull request here: the app saves what you change, and nothing is pushed.`;

const NO_SHELL_NEED_LINE =
  'Never close with `needs="shell"` for a command listed in "You can run". If a command outside it is needed, name that command in the line after the close.';

type JobParams = {
  readonly job: AutoJobName;
};

type RoleParams = {
  readonly role: AutoDelegationRole;
};

const crossingLineOf = ({ job }: JobParams): string => {
  const routes = JOBS[job].crossings.map((crossing) => `${crossing.need} to ${crossing.job}`);
  return `If the work needs what is not yours, do not do it and do not fail. Do your own part, then close with \`needs="role:<job>"\` and one line after it: what is needed, where. Jobs for it: ${routes.join(', ')}.`;
};

const NO_DESKTOP_APP_LINE =
  'Never start a desktop app: no `open -a`, no `.app` bundle. Run checks from the shell, and say in your close when a check needs an app that is not running.';

type BriefParams = {
  readonly job: AutoJobName;
  readonly area: string | null;
  readonly isWindows: boolean;
  readonly isInFolder?: boolean;
};

export const jobBriefOf = ({ job, area, isWindows, isInFolder = false }: BriefParams): string => {
  const record = JOBS[job];
  const isFolderWriter = isInFolder && record.set === 'write';
  return [
    `Job: ${job}${area === null ? '' : ` in ${area}`}. Yours: ${record.yours}.`,
    `Not yours: ${record.notYours}.`,
    isFolderWriter ? FOLDER_WRITE_LINE : SET_LINES[record.set],
    isFolderWriter ? folderRunsOf({ isWindows }) : setRunsOf({ isWindows })[record.set],
    NO_SHELL_NEED_LINE,
    NO_DESKTOP_APP_LINE,
    crossingLineOf({ job }),
  ].join('\n');
};

export const jobDoneWhenOf = ({ role }: RoleParams): string => JOBS[autoJobOf({ role })].doneWhen;

type ExpectedParams = RoleParams & SystemParams;

export const jobExpectedOf = ({ role, isWindows }: ExpectedParams): string => {
  const job = autoJobOf({ role });
  const record = JOBS[job];
  const markers = markersOfJob({ job });
  const actions =
    markers.length === 0
      ? ''
      : ` To act, write a marked action and the app performs it: ${markers.map((kind) => AUTO_MARKER_LINES[kind]).join('; ')}.`;
  const threads = job === 'scribe' ? ` ${threadsNoteOf({ isWindows })}` : '';
  return `${record.expected}${threads}${actions}${SET_NEVER_LINES[record.set]}`;
};

export const jobsMenuOf = (): string =>
  [
    'CAPABILITY TABLE. A job has one permission set, works in one area, and asks for the right job when the work is not its own. A reviewer always joins a force push. None merges.',
    ...AUTO_JOBS.map((job) => `- ${job} (${JOBS[job].set}): ${JOBS[job].when}.`),
    `SETS. ${Object.values(SET_MENU).join('. ')}.`,
  ].join('\n');
