import {
  AUTO_JOBS,
  AUTO_MARKER_LINES,
  JOBS,
  markersOfJob,
  type AutoJobName,
  type AutoPermissionSet,
} from './jobs';
import { autoJobOf, type AutoDelegationRole } from './roles';

export const AUTO_DEPENDENCIES_RULE =
  "The app installs this mount from its lockfile before you start, unless a fact line says that failed. If a check still reports missing dependencies, install them from the lockfile with the project's package manager in this mount, even if the task or the guidance says not to install: this line wins, and you write one note line saying so. Never link or copy node_modules or other files from another checkout, and never copy a .env. Commit with the repo's git hooks active: never pass --no-verify.";

const SET_LINES = {
  read: 'You read, search and run checks, and you change no file.',
  text: 'You read, search and run checks, and you change no file. The app publishes the text you mark.',
  write: `You change files only in the mount named below. ${AUTO_DEPENDENCIES_RULE}`,
  history:
    'You run every history and branch command yourself in your shell: rebase, squash, reword, reset, cherry-pick, branch create, move and delete. You change commits and branches, never file contents. The app does what git cannot do from here: push, force push, retarget, close and remote branch delete, through the marked actions of your expected output.',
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

type JobParams = {
  readonly job: AutoJobName;
};

type RoleParams = {
  readonly role: AutoDelegationRole;
};

const crossingLineOf = ({ job }: JobParams): string => {
  const routes = JOBS[job].crossings.map((crossing) => `${crossing.need} to ${crossing.job}`);
  return `If the work needs what is not yours, do not do it and do not fail. Do your own part, then run \`"$GOODBOY_BIN" agent run --job <job> --area <area> "<1 to 3 lines: what is needed, where>"\`: it prints a report or who has it, and you go on. Without that command, end with \`<<agent job="<job>" area="<area>">>what is needed, where<</agent>>\`. Jobs for it: ${routes.join(', ')}.`;
};

const NO_DESKTOP_APP_LINE =
  'Never start a desktop app: no `open -a`, no `.app` bundle. Run checks from the shell, and say in your close when a check needs an app that is not running.';

type BriefParams = {
  readonly job: AutoJobName;
  readonly area: string | null;
};

export const jobBriefOf = ({ job, area }: BriefParams): string => {
  const record = JOBS[job];
  return [
    `Job: ${job}${area === null ? '' : ` in ${area}`}. Yours: ${record.yours}.`,
    `Not yours: ${record.notYours}.`,
    SET_LINES[record.set],
    NO_DESKTOP_APP_LINE,
    crossingLineOf({ job }),
  ].join('\n');
};

export const jobDoneWhenOf = ({ role }: RoleParams): string => JOBS[autoJobOf({ role })].doneWhen;

export const jobExpectedOf = ({ role }: RoleParams): string => {
  const job = autoJobOf({ role });
  const record = JOBS[job];
  const markers = markersOfJob({ job });
  const actions =
    markers.length === 0
      ? ''
      : ` To act, write a marked action and the app performs it: ${markers.map((kind) => AUTO_MARKER_LINES[kind]).join('; ')}.`;
  return `${record.expected}${actions}${SET_NEVER_LINES[record.set]}`;
};

export const jobsMenuOf = (): string =>
  [
    'CAPABILITY TABLE. A job has one permission set, works in one area, and asks for the right job when the work is not its own. A reviewer always joins a force push. None merges.',
    ...AUTO_JOBS.map((job) => `- ${job} (${JOBS[job].set}): ${JOBS[job].when}.`),
    `SETS. ${Object.values(SET_MENU).join('. ')}.`,
  ].join('\n');
