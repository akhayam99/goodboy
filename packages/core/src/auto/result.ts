import type { AutoOutcome } from '@goodboy/db';
import { isRecord } from '@goodboy/types/helpers';
import { DECLINE_LINES } from './declineReasons';
import { infrastructurePhraseOf } from './infrastructureReason';
import { oneLine } from './oneLine';
import type { ChildClosing, ChildCompletion, ChildNeeds, ChildReturn } from './closing';
import { rolesWithCapabilityOf } from './roleCapabilities';
import { storedEnvelopeOf } from './envelope';
import { reportLinesOf } from './envelopeLines';
import { checksTextOf } from './checks';
import { isHookFailureOf, publishTextOf, type ResultPublish } from './publish';
import { STEP_OUTPUT_EXCERPT_CHARS } from '../summarizer/step-output';
import { isAutoWriterRole, type AutoDelegationRole } from './roles';
import type { AutoJobName } from './jobs';
import type { OutsidePath } from './jobScope';

export const DELEGATION_RESULT_SCHEMA_VERSION = 1;
export const DELEGATION_SUMMARY_CHARS = STEP_OUTPUT_EXCERPT_CHARS;
export const NO_CLOSING_REASON = 'no_closing_envelope';
export const DELIVERED_WITH_NOTE_REASON = 'delivered_with_note';

const NOTE_NEEDS: ReadonlySet<string> = new Set(['shell', 'writer', 'role']);

export type DelegationOutcome = AutoOutcome;

export type ProcessExit = 'ok' | 'error' | 'cancelled' | 'unknown';

export type FileOwnership = 'attempt' | 'preexisting' | 'unattributed';

export type ResultArtifact = Readonly<{
  id: string;
  kind: 'plan' | 'report' | 'wireframe';
  title: string;
  contentHash: string;
  revision: number;
  baseRevision: number | null;
}>;

export type ResultQuestion = Readonly<{
  questionId: string;
  text: string;
}>;

export type ResultChangeKind = 'added' | 'modified' | 'deleted';

export type ResultChangedFile = Readonly<{
  path: string;
  ownership: FileOwnership;
  change?: ResultChangeKind;
  runId?: string;
  added?: number;
  removed?: number;
}>;

export type ResultChangedTotals = Readonly<{
  files: number;
  added: number;
  removed: number;
}>;

export type ResultRemote = Readonly<{
  status: 'unchanged' | 'moved' | 'unknown';
  branch: string | null;
  before: string | null;
  after: string | null;
}>;

export type ResultCheck = Readonly<{
  name: string;
  status: 'pass' | 'fail' | 'unknown';
  source: 'harness' | 'child_claim';
}>;

export type ChecksNotRunReason =
  'none_ticked' | 'check_missing' | 'timed_out' | 'tree_moved' | 'tree_dirty' | 'not_available';

export type ResultSetAside = Readonly<{
  paths: ReadonlyArray<OutsidePath>;
  isRestored: boolean;
  patch: string | null;
  handover: Readonly<{ jobs: ReadonlyArray<AutoJobName>; note: string }>;
}>;

export type ResultChecksRun = Readonly<{
  verdict: 'green' | 'red' | 'not_checked';
  reason: ChecksNotRunReason | null;
  commit: string | null;
}>;

export type DelegationResultV1 = Readonly<{
  schemaVersion: 1;
  delegationId: string;
  attemptId: string;
  treeId: string;
  generation: number;
  childAgentId: string;
  role: AutoDelegationRole;
  routing: Readonly<{ provider: string; model: string; effort: string; reason: string }>;
  failovers?: ReadonlyArray<string>;
  outcome: DelegationOutcome;
  process: Readonly<{ exit: ProcessExit; turns: number; durationMs: number }>;
  declared: Readonly<{
    completion: ChildCompletion;
    summary: string;
    summarySource: 'child' | 'summarizer' | 'none';
    envelope?: unknown;
  }>;
  returned?: ChildReturn;
  verified: Readonly<{
    changedFiles: ReadonlyArray<ResultChangedFile>;
    changedTotals?: ResultChangedTotals;
    changedLines?: number;
    isChangeListUnsaved?: boolean;
    checks: ReadonlyArray<ResultCheck>;
    remote?: ResultRemote;
    checksRun?: ResultChecksRun;
    publish?: ResultPublish;
    deniedCalls?: ReadonlyArray<string>;
    setAside?: ResultSetAside;
  }>;
  artifacts: ReadonlyArray<ResultArtifact>;
  artifactPersistence: 'ok' | 'failed' | 'not_written' | 'not_applicable';
  openQuestions: ReadonlyArray<ResultQuestion>;
  cost: Readonly<{ usd: number | null; basis: 'reported' | 'reserved_ceiling' | 'estimate' }>;
  reason: string | null;
}>;

export type ResolveOutcomeParams = Readonly<{
  exit: ProcessExit;
  isTimedOut: boolean;
  closing: ChildClosing | null;
  artifactCount: number;
  artifactPersistence: DelegationResultV1['artifactPersistence'];
  isArtifactExpected: boolean;
  deniedCalls?: ReadonlyArray<string>;
  hasAttemptChanges?: boolean;
}>;

export type ResolvedOutcome = Readonly<{
  outcome: DelegationOutcome;
  reason: string | null;
}>;

type ReturnReasonParams = {
  readonly closing: ChildClosing | null;
  readonly deniedCalls: ReadonlyArray<string>;
};

const returnReasonOf = ({ closing, deniedCalls }: ReturnReasonParams): string => {
  const needs = closing?.returned?.needs ?? null;
  if (needs !== null && needs.kind === 'shell' && deniedCalls.length > 0) {
    return 'command_denied';
  }
  return needs === null ? 'needs_user' : `needs_${needs.kind}`;
};

const NEEDS_WRITER_LINE =
  '  it reads only and the task needs files changed. This is not the answer for the user: start an implementer in the same area with its report as input.';

const SHELL_CLAIM_LINE =
  '  it says it needs a command run. That is its own claim: the app saw no denied command for this agent, so state no cause for it. Read its words before you answer the user.';

const SHELL_CLAIM_DELIVERED_LINE =
  '  it finished its work and says a command did not run. That is its own claim: the app saw no denied command for this agent. The work is the result, not a failure: use it, and state no cause for the command to the user.';

type DeniedLineParams = {
  readonly deniedCalls: ReadonlyArray<string>;
};

const deniedLineOf = ({ deniedCalls }: DeniedLineParams): string =>
  `  the app recorded ${deniedCalls.length} denied tool call${deniedCalls.length === 1 ? '' : 's'} for this agent (${[...new Set(deniedCalls)].join(', ')}), so a command it ran is outside the permission set of its job. This is not the answer for the user: a push goes through "publish":"push" on the job that made the change, a pull request, a thread reply or a resolve through a scribe, which reads the review threads with the app's query tool, and a retarget, a close or a remote branch delete through a git job. Say so in the next brief. Never ask the user to change a permission or a setting for it.`;

export const resolveDelegationOutcome = ({
  exit,
  isTimedOut,
  closing,
  artifactCount,
  artifactPersistence,
  isArtifactExpected,
  deniedCalls = [],
  hasAttemptChanges = false,
}: ResolveOutcomeParams): ResolvedOutcome => {
  if (isTimedOut) {
    return { outcome: 'timed_out', reason: 'deadline_passed' };
  }
  if (exit === 'cancelled') {
    return { outcome: 'stopped', reason: 'stopped' };
  }
  if (exit === 'error') {
    return { outcome: 'failed', reason: 'process_error' };
  }
  const completion = closing?.completion ?? 'none';
  if (closing?.isLegacyBlock === true && closing.returned?.needs == null) {
    return { outcome: 'blocked', reason: returnReasonOf({ closing, deniedCalls }) };
  }
  if (isArtifactExpected && artifactPersistence === 'failed') {
    return { outcome: 'failed', reason: 'artifact_persistence_failed' };
  }
  if (isArtifactExpected && artifactPersistence === 'not_written') {
    return {
      outcome: 'failed',
      reason: completion === 'none' ? NO_CLOSING_REASON : 'report_missing',
    };
  }
  const needs = closing?.returned?.needs ?? null;
  const isDelivered = isArtifactExpected && artifactCount > 0 && artifactPersistence === 'ok';
  if (completion === 'blocked' && isDelivered && needs !== null && NOTE_NEEDS.has(needs.kind)) {
    return { outcome: 'completed', reason: DELIVERED_WITH_NOTE_REASON };
  }
  const isShellClaim = needs !== null && needs.kind === 'shell' && deniedCalls.length === 0;
  if (completion === 'blocked' && isShellClaim && hasAttemptChanges) {
    return { outcome: 'completed', reason: DELIVERED_WITH_NOTE_REASON };
  }
  if (completion === 'blocked') {
    return { outcome: 'blocked', reason: returnReasonOf({ closing, deniedCalls }) };
  }
  if (completion === 'done') {
    return { outcome: 'completed', reason: null };
  }
  const hasArtifacts = artifactCount > 0 && artifactPersistence === 'ok';
  if (exit === 'ok' && hasArtifacts) {
    return { outcome: 'completed', reason: null };
  }
  return { outcome: 'failed', reason: NO_CLOSING_REASON };
};

export type BuildResultParams = Readonly<{
  delegationId: string;
  attemptId: string;
  treeId: string;
  generation: number;
  childAgentId: string;
  role: AutoDelegationRole;
  routing: DelegationResultV1['routing'];
  failovers?: ReadonlyArray<string>;
  exit: ProcessExit;
  isTimedOut: boolean;
  turns: number;
  durationMs: number;
  closing: ChildClosing | null;
  summary: string | null;
  summarySource: 'child' | 'summarizer' | 'none';
  changedFiles: ReadonlyArray<ResultChangedFile>;
  changedTotals?: ResultChangedTotals | null;
  changedLines?: number | null;
  isChangeListUnsaved?: boolean;
  checks: ReadonlyArray<ResultCheck>;
  remote?: ResultRemote | null;
  checksRun?: ResultChecksRun | null;
  publish?: ResultPublish | null;
  artifacts: ReadonlyArray<ResultArtifact>;
  artifactPersistence: DelegationResultV1['artifactPersistence'];
  isArtifactExpected: boolean;
  openQuestions: ReadonlyArray<ResultQuestion>;
  costUsd: number | null;
  deniedCalls?: ReadonlyArray<string>;
  setAside?: ResultSetAside | null;
}>;

type TotalsParams = {
  readonly files: ReadonlyArray<ResultChangedFile>;
};

const totalsOf = ({ files }: TotalsParams): ResultChangedTotals => ({
  files: files.length,
  added: files.reduce((sum, file) => sum + (file.added ?? 0), 0),
  removed: files.reduce((sum, file) => sum + (file.removed ?? 0), 0),
});

export const buildDelegationResult = (params: BuildResultParams): DelegationResultV1 => {
  const deniedCalls = params.deniedCalls ?? [];
  const attempted = params.changedFiles.filter((file) => file.ownership === 'attempt');
  const resolved = resolveDelegationOutcome({
    exit: params.exit,
    isTimedOut: params.isTimedOut,
    closing: params.closing,
    artifactCount: params.artifacts.length,
    artifactPersistence: params.artifactPersistence,
    isArtifactExpected: params.isArtifactExpected,
    deniedCalls,
    hasAttemptChanges: attempted.length > 0,
  });
  const summary = (params.summary ?? params.closing?.summary ?? '').slice(
    0,
    DELEGATION_SUMMARY_CHARS,
  );
  const envelope =
    resolved.outcome === 'stopped' ? null : storedEnvelopeOf({ value: params.closing?.envelope });
  return {
    schemaVersion: DELEGATION_RESULT_SCHEMA_VERSION,
    delegationId: params.delegationId,
    attemptId: params.attemptId,
    treeId: params.treeId,
    generation: params.generation,
    childAgentId: params.childAgentId,
    role: params.role,
    routing: params.routing,
    ...(params.failovers !== undefined &&
      params.failovers.length > 0 && { failovers: params.failovers }),
    outcome: resolved.outcome,
    process: { exit: params.exit, turns: params.turns, durationMs: params.durationMs },
    declared: {
      completion: params.closing?.completion ?? 'none',
      summary,
      summarySource: summary === '' ? 'none' : params.summarySource,
      ...(envelope !== null && { envelope }),
    },
    ...((resolved.outcome === 'blocked' || resolved.reason === DELIVERED_WITH_NOTE_REASON) &&
      params.closing?.returned != null && { returned: params.closing.returned }),
    verified: {
      changedFiles: params.changedFiles,
      ...(attempted.length > 0 && {
        changedTotals: params.changedTotals ?? totalsOf({ files: attempted }),
      }),
      ...(params.changedLines !== undefined &&
        params.changedLines !== null && { changedLines: params.changedLines }),
      ...(params.isChangeListUnsaved === true && { isChangeListUnsaved: true }),
      checks: params.checks,
      ...(params.remote !== undefined && params.remote !== null && { remote: params.remote }),
      ...(params.checksRun !== undefined &&
        params.checksRun !== null && { checksRun: params.checksRun }),
      ...(params.publish !== undefined && params.publish !== null && { publish: params.publish }),
      ...(deniedCalls.length > 0 && { deniedCalls }),
      ...(params.setAside !== undefined &&
        params.setAside !== null && { setAside: params.setAside }),
    },
    artifacts: params.artifacts,
    artifactPersistence: params.artifactPersistence,
    openQuestions: params.openQuestions,
    cost:
      params.costUsd === null
        ? { usd: null, basis: 'estimate' }
        : { usd: params.costUsd, basis: 'reported' },
    reason: resolved.reason,
  };
};

type StoredResultParams = {
  readonly value: unknown;
};

const isArtifactEntry = ({ value }: StoredResultParams): boolean =>
  isRecord(value) &&
  typeof value['id'] === 'string' &&
  typeof value['kind'] === 'string' &&
  typeof value['title'] === 'string' &&
  typeof value['revision'] === 'number' &&
  typeof value['contentHash'] === 'string';

const isQuestionEntry = ({ value }: StoredResultParams): boolean =>
  isRecord(value) && typeof value['questionId'] === 'string' && typeof value['text'] === 'string';

const isCheckEntry = ({ value }: StoredResultParams): boolean =>
  isRecord(value) &&
  typeof value['name'] === 'string' &&
  typeof value['status'] === 'string' &&
  typeof value['source'] === 'string';

const isFileEntry = ({ value }: StoredResultParams): boolean =>
  isRecord(value) && typeof value['path'] === 'string' && typeof value['ownership'] === 'string';

const isCost = ({ value }: StoredResultParams): boolean =>
  isRecord(value) &&
  (value['usd'] === null || typeof value['usd'] === 'number') &&
  typeof value['basis'] === 'string';

const isRouting = ({ value }: StoredResultParams): boolean =>
  isRecord(value) &&
  typeof value['provider'] === 'string' &&
  typeof value['model'] === 'string' &&
  typeof value['effort'] === 'string';

const isProcess = ({ value }: StoredResultParams): boolean =>
  isRecord(value) && typeof value['turns'] === 'number' && typeof value['durationMs'] === 'number';

const isDeclared = ({ value }: StoredResultParams): boolean =>
  isRecord(value) &&
  typeof value['summary'] === 'string' &&
  typeof value['completion'] === 'string';

const isReturned = ({ value }: StoredResultParams): boolean =>
  value === undefined ||
  (isRecord(value) &&
    (value['request'] === null || typeof value['request'] === 'string') &&
    (value['needs'] === null || isRecord(value['needs'])));

type EveryParams = StoredResultParams & {
  readonly check: (params: StoredResultParams) => boolean;
};

const isListOf = ({ value, check }: EveryParams): boolean =>
  Array.isArray(value) && value.every((entry: unknown) => check({ value: entry }));

const hasResultShape = ({ value }: StoredResultParams): boolean =>
  isRecord(value) &&
  value['schemaVersion'] === DELEGATION_RESULT_SCHEMA_VERSION &&
  typeof value['delegationId'] === 'string' &&
  typeof value['childAgentId'] === 'string' &&
  typeof value['role'] === 'string' &&
  typeof value['outcome'] === 'string' &&
  isRouting({ value: value['routing'] }) &&
  isProcess({ value: value['process'] }) &&
  isDeclared({ value: value['declared'] }) &&
  isReturned({ value: value['returned'] }) &&
  isCost({ value: value['cost'] }) &&
  isRecord(value['verified']) &&
  isListOf({ value: value['verified']['changedFiles'], check: isFileEntry }) &&
  isListOf({ value: value['verified']['checks'], check: isCheckEntry }) &&
  isListOf({ value: value['artifacts'], check: isArtifactEntry }) &&
  isListOf({ value: value['openQuestions'], check: isQuestionEntry });

export const storedResultOf = ({ value }: StoredResultParams): DelegationResultV1 | null =>
  [value].find((entry): entry is DelegationResultV1 => hasResultShape({ value: entry })) ?? null;

type PartialResultParams = {
  readonly entry: unknown;
};

export const renderPartialResult = ({ entry }: PartialResultParams): string => {
  if (!isRecord(entry) || typeof entry['delegationId'] !== 'string') {
    return '- the result of one agent could not be read';
  }
  const outcome = typeof entry['outcome'] === 'string' ? entry['outcome'] : 'unknown';
  const reason = typeof entry['reason'] === 'string' ? `, ${entry['reason']}` : '';
  return `- delegation ${entry['delegationId']}: ${outcome}${reason}`;
};

type RenderResultParams = {
  readonly result: DelegationResultV1;
  readonly label?: string;
};

const REMOTE_MOVED_TEXT = 'The branch changed online while this agent worked';
const USER_ALLOWS_LINE =
  '  the user is asked to allow it: leave this agent, it starts again with the answer';

const REMOTE_UNKNOWN_TEXT =
  'Whether the branch changed online while this agent worked could not be read';

type RemoteLineParams = {
  readonly remote: ResultRemote;
};

const remoteLineOf = ({ remote }: RemoteLineParams): string | null => {
  const branch = remote.branch === null ? '' : ` (${remote.branch})`;
  if (remote.status === 'moved') {
    return `  ${REMOTE_MOVED_TEXT}${branch}`;
  }
  if (remote.status === 'unknown') {
    return `  ${REMOTE_UNKNOWN_TEXT}${branch}`;
  }
  return null;
};

type NoteParams = {
  readonly needs: ChildNeeds | null;
};

const noteRolesOf = ({ needs }: NoteParams): ReadonlyArray<string> => {
  if (needs === null) {
    return [];
  }
  if (needs.kind === 'role') {
    return [needs.role];
  }
  const capability = needs.kind === 'writer' ? 'editFiles' : 'commit';
  return rolesWithCapabilityOf({ capability });
};

const deliveredNoteLineOf = ({ needs }: NoteParams): string => {
  const roles = noteRolesOf({ needs });
  const to = roles.length === 0 ? 'the role that can' : `a role that can (${roles.join(', ')})`;
  return `  it delivered its artifact with a note on what it could not do: the artifact is the result, not a failure. Use it, and send only the gap to ${to}, never this role again with the same task`;
};

type SetAsideLineParams = {
  readonly setAside: ResultSetAside;
};

const setAsideLineOf = ({ setAside }: SetAsideLineParams): string => {
  const paths = setAside.paths.map((file) => `${file.path} (${file.kind})`).join(', ');
  const fate = setAside.isRestored
    ? 'the app put them back and kept the patch'
    : 'the app left them in the folder, nothing was restored or deleted';
  return `  it changed ${setAside.paths.length} file${setAside.paths.length === 1 ? '' : 's'} outside its job: ${paths}. ${fate}. ${setAside.handover.note}`;
};

const CHANGE_LIST_UNSAVED_TEXT = 'The list of changes could not be saved';

type FileTextParams = {
  readonly file: ResultChangedFile;
};

const changedFileTextOf = ({ file }: FileTextParams): string => {
  const kind = file.change === undefined ? '' : `, ${file.change}`;
  const size = file.added === undefined ? '' : `, +${file.added} -${file.removed ?? 0}`;
  return `${file.path} (${file.ownership}${kind}${size})`;
};

type FilesLineParams = {
  readonly verified: DelegationResultV1['verified'];
};

const changedFilesLineOf = ({ verified }: FilesLineParams): string => {
  const own = verified.changedFiles.filter((file) => file.ownership === 'attempt').length;
  const rest = (verified.changedTotals?.files ?? own) - own;
  const listed = verified.changedFiles.map((file) => changedFileTextOf({ file })).join(', ');
  return `  changed files: ${listed}${rest > 0 ? ` and ${rest} more` : ''}`;
};

const COMMIT_CLAIM = /\bcommit(?:ted|s)?\b/i;

const NO_FILES_FOR_COMMIT_LINE =
  '  it says it committed, but the app sees no changed file for this attempt: check which folder and branch it worked in before you call this done';

type SuffixParams = {
  readonly reason: string | null;
};

const infrastructureSuffixOf = ({ reason }: SuffixParams): string => {
  const phrase = infrastructurePhraseOf({ reason });
  return phrase === null ? '' : `: ${phrase}`;
};

export const renderDelegationResult = ({ result, label }: RenderResultParams): string => {
  const who =
    label === undefined
      ? `${result.role} ${result.childAgentId} (${result.delegationId})`
      : `${label} (${result.role} ${result.childAgentId}, ${result.delegationId})`;
  const lines: string[] = [
    `- ${who}: ${result.outcome}${result.reason === null ? '' : `, ${result.reason}`}${infrastructureSuffixOf({ reason: result.reason })}`,
    `  ran on ${result.routing.provider} ${result.routing.model} ${result.routing.effort}; ${result.process.turns} turns, ${Math.round(result.process.durationMs / 1000)}s, cost ${result.cost.usd === null ? 'unknown' : `${result.cost.usd.toFixed(2)} USD (${result.cost.basis})`}`,
  ];
  const declineLine = DECLINE_LINES.get(result.reason ?? '');
  if (declineLine !== undefined) {
    lines.push(`  ${declineLine}`);
    return lines.join('\n');
  }
  lines.push(...(result.failovers ?? []).map((line) => `  ${line}`));
  const envelope = storedEnvelopeOf({ value: result.declared.envelope });
  lines.push(...reportLinesOf({ result }));
  const needs = result.returned?.needs ?? null;
  const deniedCalls = result.verified.deniedCalls ?? [];
  if (needs !== null && needs.kind === 'role') {
    lines.push(`  it asks for the ${needs.role} role`);
  }
  if (needs !== null && (needs.kind === 'dependency' || needs.kind === 'protected_file')) {
    lines.push(USER_ALLOWS_LINE);
  }
  const request = result.returned?.request ?? null;
  if (request !== null && envelope === null) {
    lines.push(`  it asks: ${oneLine({ text: request })}`);
  }
  if (result.reason === DELIVERED_WITH_NOTE_REASON) {
    lines.push(
      needs !== null && needs.kind === 'shell' && deniedCalls.length === 0
        ? SHELL_CLAIM_DELIVERED_LINE
        : deliveredNoteLineOf({ needs }),
    );
  }
  if (result.reason === 'needs_shell') {
    lines.push(SHELL_CLAIM_LINE);
  }
  if (result.reason === 'needs_writer') {
    lines.push(NEEDS_WRITER_LINE);
  }
  if (result.reason === 'command_denied' && deniedCalls.length > 0) {
    lines.push(deniedLineOf({ deniedCalls }));
  }
  const setAside = result.verified.setAside;
  if (setAside !== undefined) {
    lines.push(setAsideLineOf({ setAside }));
  }
  if (result.declared.completion === 'none') {
    lines.push('  it did not close its work with the closing line');
  }
  if (result.verified.changedFiles.length > 0) {
    lines.push(changedFilesLineOf({ verified: result.verified }));
  }
  const isUnsaved = result.verified.isChangeListUnsaved === true;
  if (isUnsaved) {
    lines.push(`  ${CHANGE_LIST_UNSAVED_TEXT}: look at the files before you say what changed`);
  }
  const claimText = [
    result.declared.summary,
    envelope?.said ?? '',
    ...(envelope?.notes ?? []),
  ].join(' ');
  if (
    !isUnsaved &&
    COMMIT_CLAIM.test(claimText) &&
    result.verified.changedFiles.length === 0 &&
    isAutoWriterRole({ role: result.role })
  ) {
    lines.push(NO_FILES_FOR_COMMIT_LINE);
  }
  const remote = result.verified.remote;
  const remoteLine = remote === undefined ? null : remoteLineOf({ remote });
  if (remoteLine !== null) {
    lines.push(remoteLine);
  }
  for (const check of result.verified.checks) {
    lines.push(`  check ${check.name}: ${check.status} (${check.source})`);
  }
  const checksRun = result.verified.checksRun;
  if (checksRun !== undefined) {
    lines.push(`  ${checksTextOf({ run: checksRun, checks: result.verified.checks })}`);
  }
  const publish = result.verified.publish;
  if (publish !== undefined) {
    lines.push(`  ${publishTextOf({ publish, reader: 'lead' })}`);
    if (isHookFailureOf({ publish })) {
      lines.push('  Checks red: pre-push hook. Send a fixer with its output above');
    }
  }
  for (const artifact of result.artifacts) {
    const base = artifact.baseRevision === null ? '' : ` from version ${artifact.baseRevision}`;
    lines.push(
      `  artifact ${artifact.id} (${artifact.kind}) "${oneLine({ text: artifact.title })}" version ${artifact.revision}${base}, hash ${artifact.contentHash.slice(0, 12)}`,
    );
  }
  if (result.artifactPersistence === 'failed') {
    lines.push('  its artifact could not be saved');
  }
  if (result.artifactPersistence === 'not_written') {
    lines.push('  it wrote no report');
  }
  for (const question of result.openQuestions) {
    lines.push(`  open question ${question.questionId}: ${oneLine({ text: question.text })}`);
  }
  return lines.join('\n');
};
