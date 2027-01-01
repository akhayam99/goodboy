import type { MessageAttachment } from '@goodboy/types';
import type { ChildNeeds } from './closing';
import { substepNeedsLine } from './digest';
import { joinDeliveryParts, type LeadDeliveryPart } from './leadDeliveryPart';
import type { AutoLevel } from './level';
import { AUTO_TREE_LIMITS } from './limits';
import { reportTextOf } from './envelopeLines';
import { LEAD_PLAN_NONE_TEXT } from './leadPlanText';
import { oneLine } from './oneLine';
import {
  isQuestionPayload,
  isRefusalPayload,
  isResultsPayload,
  isUserPayload,
  type QuestionPayload,
  type RefusalPayload,
  type ResultsPayload,
  type UserFacts,
  type UserPayload,
} from './outboxPayload';
import { AUTO_NOTED_CODE, isAutoMountedCode, isAutoNoteCode } from './refusals';
import {
  renderDelegationResult,
  renderPartialResult,
  storedResultOf,
  type DelegationResultV1,
} from './result';

export type DeliveryRow = Readonly<{
  id: string;
  payload: unknown;
}>;

export type WaitingReturn = Readonly<{
  result: DelegationResultV1;
  returns: number;
  isClosed: boolean;
  isRebriefClosed: boolean;
}>;

export type BuildDeliveryParams = Readonly<{
  ledgerBlock: string;
  budgetLine: string;
  mountsLine: string;
  pullRequestLine?: string;
  userActsLine?: string;
  level?: AutoLevel;
  digestBlock: string;
  asksBlock?: string;
  exchangesBlock?: string;
  answersBlock?: string;
  filesBlock?: string;
  reportsBlock?: string;
  planBlock?: string;
  artifactsBlock: string;
  attachmentsBlock?: string;
  runLedgerBlock?: string;
  openDigestBlock?: string;
  rows: ReadonlyArray<DeliveryRow>;
  childLabels: ReadonlyMap<string, string>;
  isRestart: boolean;
  waiting?: ReadonlyArray<WaitingReturn>;
}>;

export const AUTO_RESTART_NOTICE =
  'The app restarted while you were answering. Your last answer was cut short. Read the results below again and continue from them.';

const NEEDS_TEXT = {
  shell: 'an agent that can run commands',
  writer: 'an agent that can change files',
  branch:
    'a folder on its own branch, so send the task to a new child with `branch` and `replaces`',
  decision: 'a decision from you',
  user: 'an answer from the user',
  dependency: 'a dependency the user allows',
  protected_file: 'a protected file the user allows',
  browser: 'the browser, so start a scout with `browser` set to the address',
} as const satisfies Readonly<Record<Exclude<ChildNeeds['kind'], 'role'>, string>>;

type NeedsTextParams = {
  readonly needs: ChildNeeds;
};

const needsTextOf = ({ needs }: NeedsTextParams): string =>
  needs.kind === 'role' ? `the ${needs.role} role` : NEEDS_TEXT[needs.kind];

type WaitingBlockParams = {
  readonly waiting: ReadonlyArray<WaitingReturn>;
  readonly childLabels: ReadonlyMap<string, string>;
};

type WaitingLinesParams = {
  readonly entry: WaitingReturn;
  readonly childLabels: ReadonlyMap<string, string>;
};

const waitingLinesOf = ({ entry, childLabels }: WaitingLinesParams): ReadonlyArray<string> => {
  const { result } = entry;
  const label = childLabels.get(result.childAgentId);
  const who =
    label === undefined
      ? `${result.role} ${result.childAgentId}`
      : `${label} (${result.role} ${result.childAgentId})`;
  const needs = result.returned?.needs ?? null;
  const request = result.returned?.request ?? null;
  const times = entry.returns === 1 ? 'once' : `${entry.returns} times`;
  return [
    `- ${who}, delegation ${result.delegationId}, came back ${times}:`,
    ...(request === null ? [] : [`  it asks: ${oneLine({ text: request })}`]),
    ...(needs === null ? [] : [`  it needs: ${needsTextOf({ needs })}`]),
    `  its report: ${reportTextOf({ result })}`,
    ...(entry.isClosed
      ? [
          `  it came back more than ${AUTO_TREE_LIMITS.returnsPerDelegation} times, so it cannot be continued: hand the task to another role with "replaces" or ask the user with a propose block whose child names it with "retryOf" or "replaces"`,
        ]
      : []),
    ...(entry.isRebriefClosed
      ? [
          `  its task was handed to a new agent ${AUTO_TREE_LIMITS.rebriefsPerTask} times already: ask the user with a propose block whose child names it with "retryOf" or "replaces"`,
        ]
      : []),
  ];
};

const waitingBlock = ({ waiting, childLabels }: WaitingBlockParams): string | null => {
  if (waiting.length === 0) {
    return null;
  }
  return [
    'WAITING FOR YOUR DECISION',
    'Each agent below came back to you and waits for your decision. Decide about each one: continue it with "retryOf", hand its task to another role with "replaces", release it with a release block, or ask the user with a propose block whose child names it with "retryOf" or "replaces". One you leave without a decision comes back next turn and counts as a turn without progress.',
    ...waiting.flatMap((entry) => waitingLinesOf({ entry, childLabels })),
  ].join('\n');
};

export const AUTO_RESULTS_HEADING = 'RESULTS FROM YOUR AGENTS';

type ResultsBlockParams = {
  readonly payloads: ReadonlyArray<ResultsPayload>;
  readonly childLabels: ReadonlyMap<string, string>;
};

const resultsBlock = ({ payloads, childLabels }: ResultsBlockParams): string | null => {
  if (payloads.length === 0) {
    return null;
  }
  const lines = payloads.flatMap((payload) => [
    `Results of batch ${payload.batchId}:`,
    ...payload.results.map((value) => {
      const result = storedResultOf({ value });
      if (result === null) {
        return renderPartialResult({ entry: value });
      }
      const label = childLabels.get(result.childAgentId);
      return renderDelegationResult({ result, ...(label !== undefined && { label }) });
    }),
  ]);
  return [
    AUTO_RESULTS_HEADING,
    'The user sees each result below as the card of the agent that made it, with its own report, right above your reply. Name an agent as it is named here.',
    ...lines,
  ].join('\n');
};

type QuestionsBlockParams = {
  readonly payloads: ReadonlyArray<QuestionPayload>;
};

const questionsBlock = ({ payloads }: QuestionsBlockParams): string | null => {
  if (payloads.length === 0) {
    return null;
  }
  const lines = payloads.flatMap((question) => {
    const suggestions =
      question.suggestedAnswers.length === 0
        ? []
        : [`  options: ${question.suggestedAnswers.join(' | ')}`];
    const recommended =
      question.recommendedAnswer === null ? [] : [`  recommended: ${question.recommendedAnswer}`];
    const needs =
      question.needs === undefined ? [] : [`  ${substepNeedsLine({ needs: question.needs })}`];
    return [
      `- ${question.role} ${question.childAgentId} asks (delegation ${question.delegationId}, question ${question.questionId}):`,
      `  ${question.text.replace(/\s+/g, ' ').trim()}`,
      ...suggestions,
      ...recommended,
      ...needs,
      `  Answer it with an answer block for delegation ${question.delegationId} and question ${question.questionId}, or ask the user in this chat.`,
    ];
  });
  return ['QUESTIONS FROM YOUR AGENTS', ...lines].join('\n');
};

type RefusalsBlockParams = {
  readonly payloads: ReadonlyArray<RefusalPayload>;
};

const refusalsBlock = ({ payloads }: RefusalsBlockParams): string | null => {
  if (payloads.length === 0) {
    return null;
  }
  const done = payloads.filter((payload) => isAutoMountedCode({ code: payload.code }));
  const noted = payloads.filter((payload) => payload.code === AUTO_NOTED_CODE);
  const partial = payloads.filter(
    (payload) => !isAutoNoteCode({ code: payload.code }) && payload.isPartial === true,
  );
  const refused = payloads.filter(
    (payload) => !isAutoNoteCode({ code: payload.code }) && payload.isPartial !== true,
  );
  const doneLines = done.flatMap((payload) => payload.text.split('\n').map((line) => `- ${line}`));
  const noteLines = noted.flatMap((payload) => payload.text.split('\n').map((line) => `- ${line}`));
  const partialLines = partial.flatMap((payload) => [
    `- your ${payload.action} block started, except these children (${payload.code}):`,
    ...payload.text.split('\n').map((line) => `  ${line}`),
  ]);
  const lines = refused.flatMap((payload) => [
    `- your ${payload.action} block was not started (${payload.code}):`,
    ...payload.text.split('\n').map((line) => `  ${line}`),
  ]);
  return [
    ...(doneLines.length === 0 ? [] : ['DONE', ...doneLines]),
    ...(noteLines.length === 0
      ? []
      : [
          'CHANGED BY THE APP, STARTED ANYWAY',
          ...noteLines,
          'These were started as written above. Do not send them again. Where a line is advice, follow it in your next block.',
        ]),
    ...(partialLines.length === 0
      ? []
      : [
          'PARTLY STARTED',
          ...partialLines,
          'Every other child of these blocks was started. Do not send those again. Choose again only for the children listed here.',
        ]),
    ...(lines.length === 0
      ? []
      : [
          'REFUSED, NOT DONE',
          ...lines,
          'Nothing in these blocks was started. Choose again and do not send the same block. If your last reply told the user an agent started, tell them now that it did not and what happens next.',
        ]),
  ].join('\n');
};

type ChangeLineParams = {
  readonly change: NonNullable<UserFacts['explicitChange']>;
  readonly rowId: string;
};

const changeLineOf = ({ change, rowId }: ChangeLineParams): string => {
  const { artifactId, baseRevision, commentIds } = change;
  const comments = commentIds.length === 0 ? '' : ` (comments ${commentIds.join(', ')})`;
  const child = JSON.stringify({
    revises: { artifactId, expectedRevision: baseRevision },
    changeFrom: [rowId],
    task: '<what to change>',
    reason: '<why>',
  });
  return `  this asks for changes to ${artifactId} v${baseRevision}${comments}: delegate one child ${child} (no role: the role that made it takes it), then show the new version for approval`;
};

type WaitingPlanLineParams = {
  readonly plan: NonNullable<UserFacts['waitingPlan']>;
  readonly rowId: string;
};

const waitingPlanLineOf = ({ plan, rowId }: WaitingPlanLineParams): string => {
  const approve = JSON.stringify({
    action: 'approve',
    artifact: plan.artifactId,
    revision: plan.revision,
    message: rowId,
  });
  return `  a plan waits for the user's approval: ${plan.artifactId} v${plan.revision}. Read what the user wrote and decide: if it approves the plan in any words or language, or tells you to run it, end your turn with ${approve}; if it asks a question, answer it and change nothing; only if it asks for changes, delegate a revise`;
};

type FactsLinesParams = {
  readonly facts: UserFacts;
  readonly rowId: string;
  readonly level: AutoLevel | undefined;
};

const AMBIGUOUS_ASK_LINE =
  '  more than one artifact could be meant and nothing says which: ask the user';

const AMBIGUOUS_TAKE_LINE =
  '  more than one artifact could be meant and nothing says which: take the newest and say which in one line';

const isSelfGoverned = ({ level }: Pick<FactsLinesParams, 'level'>): boolean =>
  level === 4 || level === 5;

const factsLines = ({ facts, rowId, level }: FactsLinesParams): ReadonlyArray<string> => {
  const lines: string[] = [];
  if (facts.focusArtifactId !== null) {
    lines.push(`  the user had artifact ${facts.focusArtifactId} open`);
  }
  if (facts.attachedArtifacts.length > 0) {
    lines.push(
      `  attached: ${facts.attachedArtifacts.map((ref) => `${ref.id} v${ref.revision}`).join(', ')}`,
    );
  }
  if (facts.explicitChange !== null) {
    lines.push(changeLineOf({ change: facts.explicitChange, rowId }));
  }
  if (facts.waitingPlan != null) {
    lines.push(waitingPlanLineOf({ plan: facts.waitingPlan, rowId }));
  }
  if (facts.lastResultArtifactIds.length > 0) {
    lines.push(`  artifacts in the last results: ${facts.lastResultArtifactIds.join(', ')}`);
  }
  if (facts.isAmbiguous) {
    lines.push(isSelfGoverned({ level }) ? AMBIGUOUS_TAKE_LINE : AMBIGUOUS_ASK_LINE);
  }
  return lines;
};

type AttachmentLinesParams = {
  readonly payload: UserPayload;
};

type AttachmentParams = {
  readonly image: MessageAttachment;
};

const attachmentLabelOf = ({ image }: AttachmentParams): string => {
  if (image.dir === undefined) {
    return `${image.id} (${image.fileName})`;
  }
  const separator = image.dir.includes('\\') && !image.dir.startsWith('/') ? '\\' : '/';
  const folder = image.dir.endsWith(separator) ? image.dir : `${image.dir}${separator}`;
  return `${image.id} (${image.fileName}) at ${folder}${image.relPath.replaceAll('/', separator)}`;
};

const attachmentLinesOf = ({ payload }: AttachmentLinesParams): ReadonlyArray<string> =>
  payload.images === undefined || payload.images.length === 0
    ? []
    : [`  attachments: ${payload.images.map((image) => attachmentLabelOf({ image })).join(', ')}`];

type UserRow = Readonly<{
  id: string;
  payload: UserPayload;
}>;

type UserBlockParams = {
  readonly users: ReadonlyArray<UserRow>;
  readonly level: AutoLevel | undefined;
};

export const USER_MESSAGES_HEADER = 'MESSAGES FROM THE USER, OLDEST FIRST';

const userBlock = ({ users, level }: UserBlockParams): string | null => {
  if (users.length === 0) {
    return null;
  }
  const lines = users.flatMap(({ id, payload }, index) => [
    `${index + 1}. The user wrote:`,
    payload.text,
    `  message id: ${id}`,
    ...attachmentLinesOf({ payload }),
    ...factsLines({ facts: payload.facts, rowId: id, level }),
  ]);
  return [USER_MESSAGES_HEADER, ...lines].join('\n');
};

type NewsPartParams = {
  readonly name: string;
  readonly text: string | null;
};

const newsPart = ({ name, text }: NewsPartParams): LeadDeliveryPart => ({
  name,
  text: text ?? '',
});

export const buildDeliveryParts = ({
  ledgerBlock,
  budgetLine,
  mountsLine,
  pullRequestLine = '',
  userActsLine = '',
  level,
  digestBlock,
  asksBlock = '',
  exchangesBlock = '',
  answersBlock = '',
  filesBlock = '',
  reportsBlock = '',
  planBlock = '',
  artifactsBlock,
  attachmentsBlock = '',
  runLedgerBlock = '',
  openDigestBlock,
  rows,
  childLabels,
  isRestart,
  waiting = [],
}: BuildDeliveryParams): ReadonlyArray<LeadDeliveryPart> => {
  const results: ResultsPayload[] = [];
  const questions: QuestionPayload[] = [];
  const refusals: RefusalPayload[] = [];
  const users: UserRow[] = [];
  for (const row of rows) {
    const value = row.payload;
    if (isResultsPayload(value)) {
      if (value.isRepeat !== true) {
        results.push(value);
      }
      continue;
    }
    if (isQuestionPayload(value)) {
      questions.push(value);
      continue;
    }
    if (isRefusalPayload(value)) {
      refusals.push(value);
      continue;
    }
    if (isUserPayload(value)) {
      users.push({ id: row.id, payload: value });
    }
  }
  return [
    newsPart({ name: 'restart', text: isRestart ? AUTO_RESTART_NOTICE : null }),
    newsPart({ name: 'waiting', text: waitingBlock({ waiting, childLabels }) }),
    { name: 'ledger', text: ledgerBlock, resumedText: '' },
    {
      name: 'plan',
      text: planBlock,
      ...(planBlock === LEAD_PLAN_NONE_TEXT && { resumedText: '' }),
    },
    { name: 'budget', text: budgetLine },
    { name: 'mounts', text: mountsLine },
    { name: 'pullRequest', text: pullRequestLine },
    newsPart({ name: 'userActs', text: userActsLine }),
    {
      name: 'digest',
      text: digestBlock,
      ...(openDigestBlock !== undefined && { resumedText: openDigestBlock }),
    },
    { name: 'files', text: filesBlock, resumedText: '' },
    { name: 'reports', text: reportsBlock, resumedText: '' },
    { name: 'asks', text: asksBlock, resumedText: '' },
    { name: 'answers', text: answersBlock, resumedText: '' },
    { name: 'exchanges', text: exchangesBlock, resumedText: '' },
    newsPart({ name: 'refusals', text: refusalsBlock({ payloads: refusals }) }),
    newsPart({ name: 'results', text: resultsBlock({ payloads: results, childLabels }) }),
    newsPart({ name: 'artifacts', text: artifactsBlock }),
    newsPart({ name: 'attachments', text: attachmentsBlock }),
    newsPart({ name: 'questions', text: questionsBlock({ payloads: questions }) }),
    newsPart({ name: 'user', text: userBlock({ users, level }) }),
    { name: 'runLedger', text: runLedgerBlock },
  ];
};

type DeliveryTextParams = BuildDeliveryParams & {
  readonly isResumed?: boolean;
};

export const buildDeliveryText = ({ isResumed = false, ...params }: DeliveryTextParams): string =>
  joinDeliveryParts({ parts: buildDeliveryParts(params), isResumed });
