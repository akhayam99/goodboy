import { ATTACHMENT_RESOLVER_ROLES } from './attachmentStates';
import { DECISION_FIRST_RULE } from '../decisionFirstRule';
import { jobBriefOf, jobDoneWhenOf, jobExpectedOf } from './jobBrief';
import { guardedPatternsOf, type LaunchGuard } from './launchGuard';
import { autoJobOf, isAutoWriterRole, type AutoDelegationRole } from './roles';
import { AUTO_ENVELOPE_NEEDS_CHARS, AUTO_ENVELOPE_NOTES_MAX } from './limits';
import { OUTCOME_MAX_CHARS } from './outcome';
import { OUTCOME_MARKER_EXAMPLE } from './readingOrderRule';

export const OUTCOME_EXPECTED_NOTE = `Start your last message with one \`<<outcome>>...<</outcome>>\` line of at most ${OUTCOME_MAX_CHARS} characters: the state and the result, from facts you checked, for example ${OUTCOME_MARKER_EXAMPLE} Right after it write at most ${AUTO_ENVELOPE_NOTES_MAX} short lines the Lead must know (a risk, a check result, a file it will not see); the Lead reads only that line and those lines, never the rest of your message. If your work is not ok (a check is red or the task is only partly done), add \`verdict="not_ok"\` to your closing line and, right after your notes, one line \`needs: ...\` saying what you need (at most ${AUTO_ENVELOPE_NEEDS_CHARS} characters).`;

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

export const GUIDANCE_OVERRULED_NOTE =
  'Where the Guidance forbids what the Task orders, the Task wins: do it, and write one note line saying the brief was overruled and which part.';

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
  isInFolder?: boolean;
  isWindows: boolean;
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
  readonly mountLabel: string | null;
  readonly isInFolder: boolean;
  readonly isWindows: boolean;
};

const roleSection = ({ role, mountLabel, isInFolder, isWindows }: RoleSectionParams): string =>
  jobBriefOf({ job: autoJobOf({ role }), area: mountLabel, isInFolder, isWindows });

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
  '`needs` is one of: `shell` (a command must run), `writer` (files must change), `branch` (the work belongs on another branch or a newer base), `role:<role>` (another role must do a part, for example `role:planner`), `decision` (the Lead must choose between options) or `user` (only the user can give it).';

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
  isOnPage?: boolean;
}>;

export const composeAnswerKickoff = ({
  childAgentId,
  question,
  answer,
  memory = null,
  report = null,
  isOnPage = false,
}: AnswerKickoffParams): string => {
  const sections = [
    isOnPage
      ? 'The question you left open on the page is over: the person answered it, or took the tab back.'
      : 'The Lead answered the question you asked.',
  ];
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
    `**${isOnPage ? 'Now' : 'Answer'}** ${answer}`,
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
  isInFolder = false,
  isWindows,
  facts = null,
  decisions = null,
  retryNote = null,
  instructions = null,
  isSubstep = false,
  guidance = null,
  stepLine = null,
}: DelegationKickoffParams): string => {
  const sections: string[] = [
    AUTO_KICKOFF_HEADER,
    roleSection({ role, mountLabel, isInFolder, isWindows }),
  ];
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
  if (guidanceText !== '') {
    sections.push(`**Precedence** ${GUIDANCE_OVERRULED_NOTE}`);
  }
  sections.push(`**Done when** ${doneWhen ?? jobDoneWhenOf({ role })}`);
  sections.push(
    `**Expected output** ${expected ?? jobExpectedOf({ role, isWindows })} ${OUTCOME_EXPECTED_NOTE}`,
  );
  if (inputs.length > 0) {
    sections.push(inputsSection({ inputs }));
  }
  sections.push(returnContract({ role, childAgentId, isSubstep }));
  return sections.join('\n\n');
};
