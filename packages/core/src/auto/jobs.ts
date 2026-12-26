import { AUTO_HOST_ACTIONS_MAX } from './hostActionsMax';
import type { HostAction } from './hostActions';

export const AUTO_PERMISSION_SETS = ['read', 'text', 'write', 'history'] as const;

export type AutoPermissionSet = (typeof AUTO_PERMISSION_SETS)[number];

export const AUTO_JOBS = [
  'scout',
  'planner',
  'investigator',
  'reviewer',
  'implementer',
  'tester',
  'docs',
  'scribe',
  'ci-fixer',
  'git',
] as const;

export type AutoJobName = (typeof AUTO_JOBS)[number];

export type AutoJobTier = 'light' | 'builder' | 'reviewer' | 'checker' | 'planner';

export type AutoMarkerKind = HostAction['kind'];

type JobCrossing = Readonly<{ need: string; job: AutoJobName }>;

type JobRecord = Readonly<{
  set: AutoPermissionSet;
  tier: AutoJobTier;
  when: string;
  yours: string;
  notYours: string;
  artifact: 'plan' | 'report' | null;
  doneWhen: string;
  expected: string;
  crossings: ReadonlyArray<JobCrossing>;
}>;

export const AUTO_REVIEW_FLOOR_LINES = 200;

type ArtifactBlockParams = {
  readonly kind: 'plan' | 'report';
};

const artifactBlock = ({ kind }: ArtifactBlockParams): string =>
  `A ${kind} artifact, written as one \`<<artifact v=1 kind=${kind}>>\` block that holds a JSON object with \`title\`, \`format\` ("markdown") and \`content\`, closed by \`<</artifact>>\`.`;

const REVIEW_QUESTIONS_NOTE =
  'When the task lists numbered questions, answer every question in its own line, in the order asked: `N. yes`, `N. no` or `N. not checked`, then the search, test or `file:line` behind it. A verdict names the command you ran and what it returned, never a general impression. A question you did not test is `not checked`: never guess a verdict. A search that found nothing says the pattern and where you looked.';

const LONG_REPORT_NOTE =
  ' If the report runs past a page, put it in a `<<artifact v=1 kind=report>>` block like a scout does and keep the summary short.';

const THREADS_NOTE = `Read the review threads, their ids and whether each is resolved, with \`"$GOODBOY_BIN" query github pr-comments\`: it reads every page. Never stop on a list that looks partial: read it again. At most ${AUTO_HOST_ACTIONS_MAX} marked actions run in one turn, so with more open threads write the first ${AUTO_HOST_ACTIONS_MAX} and say in your notes how many are left.`;

export const AUTO_MARKER_LINES = {
  comment: '`<<pr-comment>>text<</pr-comment>>` comments on the pull request',
  reply: '`<<thread-reply id="PRRT_...">>text<</thread-reply>>` answers a review thread',
  resolve: '`<<thread-resolve id="PRRT_...">><</thread-resolve>>` resolves a review thread',
  retarget:
    '`<<pr-retarget base="main">><</pr-retarget>>` changes the base of the open pull request',
  close: '`<<pr-close>><</pr-close>>` closes the open pull request and keeps its branch',
  deleteBranch:
    '`<<branch-delete name="old-branch">><</branch-delete>>` deletes a remote branch: the user is asked first, and it is refused while an open pull request uses the branch',
  renameBranch:
    '`<<branch-rename mount="m1" from="old-name" to="new-name">><</branch-rename>>` renames the local branch of the mount you name and keeps the mount on it: two mounts often have a branch with the same name, so always name one',
  dropArea:
    '`<<area-drop mount="m1">><</area-drop>>` drops an area: it unmounts it, removes its folder and deletes its run branch when that branch was never pushed',
} as const satisfies Readonly<Record<AutoMarkerKind, string>>;

export const AUTO_SET_MARKERS = {
  read: [],
  text: ['comment', 'reply', 'resolve'],
  write: [],
  history: ['retarget', 'close', 'deleteBranch', 'renameBranch', 'dropArea'],
} as const satisfies Readonly<Record<AutoPermissionSet, ReadonlyArray<AutoMarkerKind>>>;

export const JOBS = {
  scout: {
    set: 'read',
    tier: 'light',
    when: 'find where something is or how it works',
    yours: 'nothing',
    notYours: 'any file, history, pull request text',
    artifact: 'report',
    doneWhen:
      'The question is answered with file references, or the search is exhausted and the gaps are listed.',
    expected: artifactBlock({ kind: 'report' }),
    crossings: [{ need: 'a change', job: 'implementer' }],
  },
  planner: {
    set: 'read',
    tier: 'planner',
    when: 'plan the steps, risks and checks before anything changes',
    yours: 'nothing',
    notYours: 'any file, history, pull request text',
    artifact: 'plan',
    doneWhen: 'A plan with steps, risks and acceptance checks exists and covers the request.',
    expected: artifactBlock({ kind: 'plan' }),
    crossings: [{ need: 'missing facts', job: 'scout' }],
  },
  investigator: {
    set: 'read',
    tier: 'checker',
    when: 'diagnose a failure and find its cause',
    yours: 'nothing',
    notYours: 'any file, history, pull request text',
    artifact: 'report',
    doneWhen:
      'A root cause is stated with evidence, and a fix is proposed. The fix itself is a later hand-over.',
    expected: artifactBlock({ kind: 'report' }),
    crossings: [{ need: 'the fix', job: 'implementer' }],
  },
  reviewer: {
    set: 'read',
    tier: 'reviewer',
    when: `judge diffs past ${AUTO_REVIEW_FLOOR_LINES} lines or protected files`,
    yours: 'nothing',
    notYours: 'any file, history, pull request text',
    artifact: 'report',
    doneWhen:
      'A verdict (approve or changes needed) with findings ordered by severity, on the named snapshot.',
    expected: `${artifactBlock({ kind: 'report' })} ${REVIEW_QUESTIONS_NOTE}`,
    crossings: [{ need: 'fixes', job: 'implementer' }],
  },
  implementer: {
    set: 'write',
    tier: 'builder',
    when: 'change source code and commit it',
    yours: 'code, tests, config, and the docs its change makes stale',
    notYours: 'history rewrite, pull request text',
    artifact: null,
    doneWhen:
      'The change is made in the mount, it builds, and the listed checks pass or their failure is explained. Nothing is pushed.',
    expected: `A short text summary and the results of the checks you ran.${LONG_REPORT_NOTE}`,
    crossings: [
      { need: 'a rebase', job: 'git' },
      { need: 'pull request text', job: 'scribe' },
    ],
  },
  tester: {
    set: 'write',
    tier: 'builder',
    when: 'write or fix tests for a named behavior',
    yours: 'tests, fixtures, snapshots, test config',
    notYours: 'production code, docs, history, pull request text',
    artifact: null,
    doneWhen: 'The named behavior has tests that pass, or a failing case is shown with its output.',
    expected: `A short text summary and the results of the tests you ran.${LONG_REPORT_NOTE}`,
    crossings: [{ need: 'a production fix', job: 'implementer' }],
  },
  docs: {
    set: 'write',
    tier: 'light',
    when: 'write documentation, a README or a changelog',
    yours: 'docs, README, changelog, release notes',
    notYours: 'code, tests, history, pull request text',
    artifact: null,
    doneWhen: 'The documentation change is made and nothing else changed.',
    expected: `A short text summary and the results of the checks you ran.${LONG_REPORT_NOTE}`,
    crossings: [{ need: 'a code fix', job: 'implementer' }],
  },
  scribe: {
    set: 'text',
    tier: 'light',
    when: 'write pull request text, comments and replies, which the app publishes; `"merge":true` if goal or guidance asks to merge',
    yours: 'text the app publishes: pull request, comments, replies',
    notYours: 'every file, history',
    artifact: null,
    doneWhen:
      'The pull request title and description are written from the diff of the branch, or the marked comments, thread replies and resolves asked for are written. The app publishes them.',
    expected: `The pull request text in one \`<<pr-title>>...<</pr-title>>\` block and one \`<<pr-body>>...<</pr-body>>\` block. The pull request is opened for you. ${THREADS_NOTE}`,
    crossings: [{ need: 'a code change', job: 'implementer' }],
  },
  'ci-fixer': {
    set: 'write',
    tier: 'builder',
    when: 'fix a failing check and commit it, never push',
    yours: 'what the red check needs',
    notYours: 'history rewrite, pull request text',
    artifact: null,
    doneWhen:
      'The failing check passes locally, or its failure is explained, and the fix is committed. Nothing is pushed.',
    expected: `A short text summary, the commit you made and the checks you ran.${LONG_REPORT_NOTE}`,
    crossings: [{ need: 'a rebase', job: 'git' }],
  },
  git: {
    set: 'history',
    tier: 'light',
    when: 'rebase, squash, reword, retarget, close a pull request, delete remote branches, force push',
    yours: 'commits and branches: rebase, squash, reword, reorder, split, delete and move branches',
    notYours: 'file contents',
    artifact: null,
    doneWhen:
      'The branch history or the host branch is changed as asked, the final tree is unchanged unless the task says otherwise, and the marked host actions asked for are written. Nothing is pushed by command.',
    expected:
      'The new commit list (sha and subject) and what is left to do. You run every history and branch command yourself in your shell.',
    crossings: [{ need: 'a conflict', job: 'implementer' }],
  },
} as const satisfies Readonly<Record<AutoJobName, JobRecord>>;

const NAME_JOBS: Readonly<Record<string, AutoJobName>> = {
  reader: 'scout',
  builder: 'implementer',
  rewriter: 'git',
};

type JobNameParams = {
  readonly name: unknown;
};

export const autoJobOfName = ({ name }: JobNameParams): AutoJobName | null => {
  if (typeof name !== 'string') {
    return null;
  }
  const exact = AUTO_JOBS.find((job) => job === name);
  if (exact !== undefined) {
    return exact;
  }
  return Object.hasOwn(NAME_JOBS, name) ? (NAME_JOBS[name] ?? null) : null;
};

type JobParams = {
  readonly job: AutoJobName;
};

export const markersOfJob = ({ job }: JobParams): ReadonlyArray<AutoMarkerKind> =>
  AUTO_SET_MARKERS[JOBS[job].set];

type MarkerParams = JobParams & {
  readonly kind: AutoMarkerKind;
};

export const canJobEmitMarker = ({ job, kind }: MarkerParams): boolean =>
  markersOfJob({ job }).some((candidate) => candidate === kind);
