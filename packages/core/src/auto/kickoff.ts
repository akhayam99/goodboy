import { ATTACHMENT_RESOLVER_ROLES } from './attachmentStates';
import { AUTO_HOST_ACTIONS_MAX } from './hostActions';
import { DECISION_FIRST_RULE } from '../decisionFirstRule';
import { ROLE_REGISTRY } from '../roles';
import { guardedPatternsOf, type LaunchGuard } from './launchGuard';
import { isAutoWriterRole, type AutoDelegationRole } from './roles';
import { AUTO_ENVELOPE_NEEDS_CHARS, AUTO_ENVELOPE_NOTES_MAX } from './limits';
import { OUTCOME_MAX_CHARS } from './outcome';
import { OUTCOME_MARKER_EXAMPLE } from './readingOrderRule';

export const AUTO_DEFAULT_DONE_WHEN = {
  scout:
    'The question is answered with file references, or the search is exhausted and the gaps are listed.',
  planner: 'A plan with steps, risks and acceptance checks exists and covers the request.',
  implementer:
    'The change is made in the mount, it builds, and the listed checks pass or their failure is explained. Nothing is pushed.',
  investigator:
    'A root cause is stated with evidence, and a fix is proposed. The fix itself is a later hand-over.',
  tester: 'The named behavior has tests that pass, or a failing case is shown with its output.',
  reviewer:
    'A verdict (approve or changes needed) with findings ordered by severity, on the named snapshot.',
  docs: 'The documentation change is made and nothing else changed.',
  scribe:
    'The pull request title and description are written from the diff of the branch, or the marked comments, thread replies and resolves asked for are written. The app publishes them.',
  'ci-fixer':
    'The failing check passes locally, or its failure is explained, and the fix is committed. Nothing is pushed.',
  rewriter:
    'The commits of the branch are rewritten as asked, the final tree is unchanged unless the task says otherwise, and nothing is pushed.',
  git: 'The branch history or the host branch is changed as asked, the final tree is unchanged unless the task says otherwise, and the marked host actions asked for are written. Nothing is pushed by command.',
} as const satisfies Readonly<Record<AutoDelegationRole, string>>;

const artifactBlock = (kind: 'plan' | 'report'): string =>
  `A ${kind} artifact, written as one \`<<artifact v=1 kind=${kind}>>\` block that holds a JSON object with \`title\`, \`format\` ("markdown") and \`content\`, closed by \`<</artifact>>\`.`;

const LONG_REPORT_NOTE =
  ' If the report runs past a page, put it in a `<<artifact v=1 kind=report>>` block like a scout does and keep the summary short.';

const SCRIBE_THREADS_NOTE = `Read the review threads, their ids and whether each is resolved, with \`"$GOODBOY_BIN" query github pr-comments\`: it reads every page. Never stop on a list that looks partial: read it again. At most ${AUTO_HOST_ACTIONS_MAX} marked actions run in one turn, so with more open threads write the first ${AUTO_HOST_ACTIONS_MAX} and say in your notes how many are left.`;

export const AUTO_DEFAULT_EXPECTED = {
  scout: artifactBlock('report'),
  planner: artifactBlock('plan'),
  implementer: `A short text summary and the results of the checks you ran.${LONG_REPORT_NOTE}`,
  investigator: artifactBlock('report'),
  tester: `A short text summary and the results of the tests you ran.${LONG_REPORT_NOTE}`,
  reviewer: artifactBlock('report'),
  docs: `A short text summary and the results of the checks you ran.${LONG_REPORT_NOTE}`,
  scribe:
    'The pull request text in one `<<pr-title>>...<</pr-title>>` block and one `<<pr-body>>...<</pr-body>>` block. The pull request is opened for you. To comment, answer a review thread or resolve one, write a marked action and the app publishes it: `<<pr-comment>>text<</pr-comment>>`, `<<thread-reply id="PRRT_...">>text<</thread-reply>>`, `<<thread-resolve id="PRRT_...">><</thread-resolve>>`. ' +
    SCRIBE_THREADS_NOTE +
    ' Never run gh to write, edit files, commit, git push or merge.',
  'ci-fixer': `A short text summary, the commit you made and the checks you ran.${LONG_REPORT_NOTE}`,
  rewriter: 'The new commit list (sha and subject) and the checks you ran.',
  git: 'The new commit list (sha and subject) and what is left to do. To change the base of the open pull request, write `<<pr-retarget base="main">><</pr-retarget>>`. To close the open pull request and keep its branch, write `<<pr-close>><</pr-close>>`. To delete a remote branch, write `<<branch-delete name="old-branch">><</branch-delete>>`: the user is asked first, and it is refused while an open pull request uses the branch. The app performs all three. Never run git push, gh pr edit or gh api to write: the app pushes your commits when the Lead asked for it, with a backup and the user\'s confirmation for a force push.',
} as const satisfies Readonly<Record<AutoDelegationRole, string>>;

export const OUTCOME_EXPECTED_NOTE = `Start your last message with one \`<<outcome>>...<</outcome>>\` line of at most ${OUTCOME_MAX_CHARS} characters: the state and the result, from facts you checked, for example ${OUTCOME_MARKER_EXAMPLE} Right after it write at most ${AUTO_ENVELOPE_NOTES_MAX} short lines the Lead must know (a risk, a check result, a file it will not see); the Lead reads only that line and those lines, never the rest of your message. If your work is not ok (a check is red or the task is only partly done), add \`verdict="not_ok"\` to your closing line and, right after your notes, one line \`needs: ...\` saying what you need (at most ${AUTO_ENVELOPE_NEEDS_CHARS} characters).`;

export const AUTO_DEPENDENCIES_RULE =
  "If dependencies are missing, install them with the project's package manager in this mount. Never link or copy node_modules or other files from another checkout.";

type GuardBriefParams = {
  readonly guard: LaunchGuard;
  readonly childAgentId: string;
};

type StopLineParams = {
  readonly childAgentId: string;
  readonly need: 'dependency' | 'protected_file';
};

const stopLineOf = ({ childAgentId, need }: StopLineParams): string =>
  `stop and end your last message with \`<<step-done id="${childAgentId}" status="returned" needs="${need}">>\` on its own line`;

export const launchGuardBriefOf = ({ guard, childAgentId }: GuardBriefParams): string | null => {
  const parts: string[] = [];
  if (guard.dependencies === 'ask') {
    parts.push(
      `**Dependencies** Do not add or upgrade a dependency and do not edit a manifest or a lockfile: your tools refuse it and the package managers run offline. Installing what the lockfile already holds is fine. If the work needs a new one, ${stopLineOf({ childAgentId, need: 'dependency' })} and one line after it: the package, the exact version and why, for example \`nock 14.0.1: stubs the host in the retry tests\`. You start again once the user answers.`,
    );
  }
  if (guard.allowedPackages.length > 0) {
    parts.push(
      `**Allowed for this attempt** You may add ${guard.allowedPackages.join(', ')}. No other dependency. The add and upgrade commands stay blocked: write that one entry in the manifest yourself, at that exact version, then run the install command without arguments so the lockfile follows.`,
    );
  }
  const kept = guardedPatternsOf({ guard });
  if (kept.length > 0) {
    parts.push(
      `**Protected files** Do not change CI config, git hooks or code owners (${kept.join(', ')}). If the work needs one changed, ${stopLineOf({ childAgentId, need: 'protected_file' })} and one line after it: the path and why. You start again once the user answers.`,
    );
  }
  if (guard.allowedPaths.length > 0) {
    parts.push(`**Allowed for this attempt** You may change ${guard.allowedPaths.join(', ')}.`);
  }
  return parts.length === 0 ? null : parts.join('\n\n');
};

export const AUTO_KICKOFF_HEADER =
  'The Lead started you and reads your report. A question you ask goes to the Lead first. Never emit `<<fan-out>>`, `<<scout-split>>` or `<<handoff>>` markers and never start other agents yourself: the Lead does that.';

const GUIDANCE_HEADING = '**Guidance**\n';

const TASK_HEADING = '\n\n**Task** ';

type KickoffGuidanceParams = {
  readonly kickoff: string;
};

export const kickoffGuidanceOf = ({ kickoff }: KickoffGuidanceParams): string | null => {
  const start = kickoff.indexOf(`\n\n${GUIDANCE_HEADING}`);
  if (start === -1) {
    return null;
  }
  const rest = kickoff.slice(start + 2 + GUIDANCE_HEADING.length);
  const end = rest.indexOf(TASK_HEADING);
  const text = (end === -1 ? rest : rest.slice(0, end)).trim();
  return text === '' ? null : text;
};

export type KickoffArtifactInput = Readonly<{
  artifactId: string;
  kind: string;
  title: string;
  revision: number;
  body: string;
}>;

export type KickoffHistoryEntry = Readonly<{
  revision: number;
  author: string;
  ask: string | null;
}>;

export type KickoffRevise = Readonly<{
  artifactId: string;
  kind: string;
  title: string;
  revision: number;
  body: string;
  userWords: ReadonlyArray<string>;
  autoReading: string | null;
  history: ReadonlyArray<KickoffHistoryEntry>;
}>;

export type DelegationKickoffParams = Readonly<{
  role: AutoDelegationRole;
  childAgentId: string;
  task: string;
  doneWhen: string | null;
  expected: string | null;
  inputs: ReadonlyArray<KickoffArtifactInput>;
  revise: KickoffRevise | null;
  mountLabel: string | null;
  facts?: string | null;
  decisions?: string | null;
  retryNote?: string | null;
  instructions?: string | null;
  isSubstep?: boolean;
  stepLine?: string | null;
  guidance?: string | null;
}>;

type RoleSectionParams = {
  readonly role: AutoDelegationRole;
};

const roleSection = ({ role }: RoleSectionParams): string => {
  const access = isAutoWriterRole({ role })
    ? `You change ${role === 'git' ? 'commits and branches, never file contents,' : 'files,'} only in the mount named below. ${AUTO_DEPENDENCIES_RULE}`
    : 'You read only. You never change a file.';
  return [`**Role** ${role}. ${ROLE_REGISTRY[role].explain.does}`, access].join(' ');
};

type InputsParams = {
  readonly inputs: ReadonlyArray<KickoffArtifactInput>;
};

const inputsSection = ({ inputs }: InputsParams): string =>
  inputs
    .map(
      (input) =>
        `**Earlier ${input.kind}** ${input.title} (${input.artifactId}, version ${input.revision})\n${input.body}`,
    )
    .join('\n\n');

type ReviseSectionParams = {
  readonly revise: KickoffRevise;
};

const reviseSection = ({ revise }: ReviseSectionParams): string => {
  const next = revise.revision + 1;
  const parts: string[] = [
    `**Task** Revise the ${revise.kind} ${revise.title}, now at version ${revise.revision}, into version ${next}.`,
  ];
  if (revise.userWords.length > 0) {
    parts.push(['**The user wrote (verbatim)**', ...revise.userWords].join('\n'));
  }
  if (revise.autoReading !== null) {
    parts.push(`**The Lead's reading** ${revise.autoReading}`);
  }
  parts.push(
    `**Rules** Write the full updated ${revise.kind} as one ${revise.kind} block, never a patch. Keep every part and sentence the change did not touch. Keep the structured metadata of the ${revise.kind}.`,
  );
  if (revise.history.length > 0) {
    parts.push(
      [
        '**Earlier changes, newest first** Do not undo them.',
        ...revise.history.map(
          (entry) =>
            `- version ${entry.revision} by ${entry.author}${entry.ask === null ? '' : `: ${entry.ask}`}`,
        ),
      ].join('\n'),
    );
  }
  parts.push(`**Current version ${revise.revision}**\n${revise.body}`);
  return parts.join('\n\n');
};

type ReturnContractParams = {
  readonly role: AutoDelegationRole;
  readonly childAgentId: string;
  readonly isSubstep: boolean;
};

const NEEDS_RULE =
  'When you cannot finish without a scout or an investigator, add `needs="scout"` or `needs="investigator"` to that question block: the Lead may start one and answers you with its report.';

const RETURN_NEEDS_RULE =
  '`needs` is one of: `shell` (a command must run), `writer` (files must change), `role:<role>` (another role must do a part, for example `role:planner`), `decision` (the Lead must choose between options) or `user` (only the user can give it).';

const READING_REPORT_RULE =
  'You read only: write your report in this reply, as the expected output above, also when you return. Never write it to a plan file.';

export const ATTACHMENT_REPORT_RULE =
  'If you were given attachments, add `addressed="<file names>"` to your closing line for the ones you acted on and `not_relevant="<file names>"` for the ones you saw and left alone, comma separated. Say nothing for a file you are unsure of.';

const returnContract = ({ role, childAgentId, isSubstep }: ReturnContractParams): string =>
  [
    `**Return** When the work is done, end your last message with \`<<step-done id="${childAgentId}">>\` on its own line. If you cannot finish, do what you can, write your report, then end with \`<<step-done id="${childAgentId}" status="returned" needs="shell">>\` and one line after it: what you need. Your work and your report are kept.`,
    RETURN_NEEDS_RULE,
    ...(isAutoWriterRole({ role }) ? [] : [READING_REPORT_RULE]),
    ...(ATTACHMENT_RESOLVER_ROLES.some((candidate) => candidate === role)
      ? [ATTACHMENT_REPORT_RULE]
      : []),
    `When only the user or the Lead can decide something, ask it in one \`<<ctx-question blocking="true">>the question<</ctx-question>>\` block and stop. ${DECISION_FIRST_RULE}`,
    ...(isSubstep ? [] : [NEEDS_RULE]),
    'Do not hand the work to another agent, do not split it into several agents, and do not start subagents. If the result needs more work, say so and the Lead decides.',
  ].join('\n');

export type AnswerKickoffParams = Readonly<{
  childAgentId: string;
  question: string;
  answer: string;
  memory?: Readonly<{ brief: string; tail: string | null }> | null;
  report?: string | null;
}>;

export const composeAnswerKickoff = ({
  childAgentId,
  question,
  answer,
  memory = null,
  report = null,
}: AnswerKickoffParams): string => {
  const sections = ['The Lead answered the question you asked.'];
  if (memory !== null && memory.brief !== '') {
    sections.push(
      'Your session was not kept, so here is what you were given and where you stopped.',
      memory.brief,
    );
    if (memory.tail !== null && memory.tail !== '') {
      sections.push(`**Where you stopped** ${memory.tail}`);
    }
  }
  sections.push(
    `**Your question** ${question}`,
    `**Answer** ${answer}`,
    ...(report === null || report === '' ? [] : [`**Report handed over**\n${report}`]),
    `Continue the work. When it is done, end your last message with \`<<step-done id="${childAgentId}">>\` on its own line, as before.`,
  );
  return sections.join('\n\n');
};

export const composeDelegationKickoff = ({
  role,
  childAgentId,
  task,
  doneWhen,
  expected,
  inputs,
  revise,
  mountLabel,
  facts = null,
  decisions = null,
  retryNote = null,
  instructions = null,
  isSubstep = false,
  guidance = null,
  stepLine = null,
}: DelegationKickoffParams): string => {
  const sections: string[] = [AUTO_KICKOFF_HEADER, roleSection({ role })];
  if (retryNote !== null) {
    sections.push(`**Retry** ${retryNote}`);
  }
  if (instructions !== null) {
    sections.push(`**New instructions** ${instructions}`);
  }
  if (mountLabel !== null) {
    sections.push(`**Mount** ${mountLabel}`);
  }
  if (facts !== null) {
    sections.push(facts);
  }
  if (decisions !== null) {
    sections.push(decisions);
  }
  const guidanceText = guidance?.trim() ?? '';
  if (guidanceText !== '') {
    sections.push(`${GUIDANCE_HEADING}${guidanceText}`);
  }
  if (stepLine !== null) {
    sections.push(`**Plan step** ${stepLine}`);
  }
  sections.push(revise === null ? `**Task** ${task}` : reviseSection({ revise }));
  sections.push(`**Done when** ${doneWhen ?? AUTO_DEFAULT_DONE_WHEN[role]}`);
  sections.push(
    `**Expected output** ${expected ?? AUTO_DEFAULT_EXPECTED[role]} ${OUTCOME_EXPECTED_NOTE}`,
  );
  if (inputs.length > 0) {
    sections.push(inputsSection({ inputs }));
  }
  sections.push(returnContract({ role, childAgentId, isSubstep }));
  return sections.join('\n\n');
};
