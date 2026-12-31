import { WORKFLOW_ROUTING_REASON_LIMIT } from '../orchestrator/parseWorkflowRoutingProposal';
import { sha256Hex } from '../slug/sha256';
import { browserAddressOf } from './browserAddressOf';
import { delegateChildListOf } from './delegateChildListOf';
import { delegateChildKeysOf } from './delegateChildKeysOf';
import { repairedJsonOf } from './repairedJsonOf';
import { AUTO_FACTS_MOUNTS_MAX } from './limits';
import { isNamedBranch } from './mountSpec';
import { parseDelegatePublish, type DelegatePublish } from './publish';
import type { AutoRefusalCode } from './refusals';
import {
  nearestAutoDelegationRole,
  parseAutoDelegationRole,
  type AutoDelegationRole,
} from './roles';
import { isEffortLevel } from '@goodboy/types';
import { clippedTextOf, isRecord } from '@goodboy/types/helpers';

export const DELEGATE_TASK_CHARS = 8_000;
export const DELEGATE_FIELD_CHARS = 1_000;
export const DELEGATE_REASON_CHARS = 240;
export const DELEGATE_LIST_MAX = 8;
export const DELEGATE_OUTLINE_MAX = 40;
export const DELEGATE_TITLE_WORDS = 8;

export const DELEGATE_REVISES_SHAPE =
  '"revises":{"artifactId":"<artifact id>","expectedRevision":<version number>}';

export const DELEGATE_REVISE_REASON = 'The user asked for changes to this artifact.';
export const DELEGATE_DEFAULT_REASON = 'The Lead handed this work over.';
export const DELEGATE_CONTINUE_REASON = 'The Lead continued this agent.';
export const DELEGATE_FALLBACK_ROLE = 'scout';

export type DelegateRevise = Readonly<{
  artifactId: string;
  expectedRevision: number | null;
}>;

export type DelegateChildSpec = Readonly<{
  role: AutoDelegationRole | null;
  title: string | null;
  goal?: string;
  outline?: ReadonlyArray<string>;
  task: string;
  reason: string;
  roleReason: string | null;
  provider: string | null;
  model: string | null;
  effort: string | null;
  ignoredEffort?: string;
  modelReason: string | null;
  taskType: string | null;
  difficulty: string | null;
  doneWhen: string | null;
  expected: string | null;
  artifactIds: ReadonlyArray<string>;
  attachmentNames?: ReadonlyArray<string>;
  mount: string | null;
  branch?: string;
  revises: DelegateRevise | null;
  changeFrom: ReadonlyArray<string>;
  publish: DelegatePublish | null;
  facts: ReadonlyArray<string>;
  decisions: ReadonlyArray<string>;
  forQuestion: string | null;
  retryOf: string | null;
  replaces: string | null;
  shouldConfirm: boolean;
  isMergeAsked: boolean;
  isUserAsked: boolean;
  isMore?: boolean;
  step: string | null;
  browser?: string;
  save?: string;
  notes?: ReadonlyArray<string>;
}>;

export type DelegateChildRefusal = Readonly<{
  slot: number;
  code: AutoRefusalCode;
  message: string;
}>;

export type DelegateSpecOutcome =
  | Readonly<{
      kind: 'ok';
      children: ReadonlyArray<DelegateChildSpec>;
      slots: ReadonlyArray<number>;
      refused: ReadonlyArray<DelegateChildRefusal>;
      hash: string;
    }>
  | Readonly<{
      kind: 'refused';
      code: AutoRefusalCode;
      message: string;
      perChild: ReadonlyArray<DelegateChildRefusal>;
    }>;

type RecordValue = Readonly<Record<string, unknown>>;

type TitleParams = {
  readonly value: unknown;
};

const titleOf = ({ value }: TitleParams): string | null => {
  const text = clippedTextOf({ value, max: DELEGATE_FIELD_CHARS });
  if (text === null) {
    return null;
  }
  return text.split(/\s+/).slice(0, DELEGATE_TITLE_WORDS).join(' ');
};

type ListParams = {
  readonly value: unknown;
  readonly max?: number;
};

const listOf = ({ value, max = DELEGATE_LIST_MAX }: ListParams): ReadonlyArray<string> => {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: string[] = [];
  for (const entry of value) {
    const text = clippedTextOf({ value: entry, max: DELEGATE_FIELD_CHARS });
    if (text !== null && !out.includes(text)) {
      out.push(text);
    }
  }
  return out.slice(0, max);
};

type CardWordsParams = {
  readonly raw: RecordValue;
};

export const delegateCardWordsOf = ({
  raw,
}: CardWordsParams): Pick<DelegateChildSpec, 'goal' | 'outline'> => {
  const goal = clippedTextOf({ value: raw['goal'], max: DELEGATE_TASK_CHARS });
  const outline = listOf({ value: raw['outline'], max: DELEGATE_OUTLINE_MAX });
  return {
    ...(goal !== null && { goal }),
    ...(outline.length > 0 && { outline }),
  };
};

type EffortParams = {
  readonly value: unknown;
};

type EffortOutcome = Readonly<{ effort: string | null; ignoredEffort?: string }>;

const specEffortOf = ({ value }: EffortParams): EffortOutcome => {
  const text = clippedTextOf({ value, max: DELEGATE_FIELD_CHARS });
  if (text === null) {
    return { effort: null };
  }
  const lowered = text.toLowerCase();
  return isEffortLevel(lowered) ? { effort: lowered } : { effort: null, ignoredEffort: text };
};

type ModelReasonParams = {
  readonly value: unknown;
};

const modelReasonOf = ({ value }: ModelReasonParams): string | null =>
  clippedTextOf({ value, max: WORKFLOW_ROUTING_REASON_LIMIT });

type ReviseParams = {
  readonly value: unknown;
};

const REVISION_KEYS = ['expectedRevision', 'revision', 'version'] as const;

const revisionOf = ({ value }: ReviseParams): number | null | 'invalid' => {
  if (value === undefined || value === null) {
    return null;
  }
  const text = typeof value === 'string' ? value.trim().replace(/^v/i, '') : null;
  const revision = text === null ? value : Number(text === '' ? Number.NaN : text);
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1) {
    return 'invalid';
  }
  return revision;
};

const reviseOf = ({ value }: ReviseParams): DelegateRevise | null | 'invalid' => {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string') {
    const artifactId = clippedTextOf({ value, max: DELEGATE_FIELD_CHARS });
    return artifactId === null ? 'invalid' : { artifactId, expectedRevision: null };
  }
  if (!isRecord(value)) {
    return 'invalid';
  }
  const artifactId = clippedTextOf({
    value: value['artifactId'] ?? value['artifact'] ?? value['id'],
    max: DELEGATE_FIELD_CHARS,
  });
  const key = REVISION_KEYS.find((candidate) => value[candidate] !== undefined);
  const revision = revisionOf({ value: key === undefined ? null : value[key] });
  if (artifactId === null || revision === 'invalid') {
    return 'invalid';
  }
  return { artifactId, expectedRevision: revision };
};

type ChildParams = {
  readonly raw: unknown;
  readonly slot: number;
};

type ChildOutcome =
  | Readonly<{ kind: 'ok'; child: DelegateChildSpec }>
  | Readonly<{ kind: 'refused'; refusal: DelegateChildRefusal }>;

const refuse = ({ slot, code, message }: DelegateChildRefusal): ChildOutcome => ({
  kind: 'refused',
  refusal: { slot, code, message },
});

type BrowserRefusalParams = {
  readonly slot: number;
};

const browserRefusalOf = ({ slot }: BrowserRefusalParams): ChildOutcome =>
  refuse({
    slot,
    code: 'spec_invalid',
    message: `child ${slot + 1}: "browser" needs a full https address, or http on localhost`,
  });

const RETRY_EXCLUSIVE_KEYS = [
  'title',
  'doneWhen',
  'expected',
  'artifacts',
  'mount',
  'area',
  'revises',
  'changeFrom',
  'decisions',
  'forQuestion',
  'taskType',
  'difficulty',
  'weight',
  'replaces',
] as const;

type ConfirmParams = {
  readonly value: unknown;
  readonly slot: number;
};

type ConfirmOutcome = Readonly<{ shouldConfirm: boolean; notes: ReadonlyArray<string> }>;

const TRUE_WORDS: ReadonlySet<string> = new Set(['true', 'yes', 'y', '1']);
const FALSE_WORDS: ReadonlySet<string> = new Set(['false', 'no', 'n', '0']);

const confirmFlagOf = ({ value, slot }: ConfirmParams): ConfirmOutcome => {
  if (value === undefined || value === null || typeof value === 'boolean') {
    return { shouldConfirm: value === true, notes: [] };
  }
  const word = String(value).trim().toLowerCase();
  const shouldConfirm = TRUE_WORDS.has(word);
  const isKnown = shouldConfirm || FALSE_WORDS.has(word);
  const read = `child ${slot + 1}: "confirm" was not a boolean, so it was read as ${shouldConfirm ? 'true' : 'false'}`;
  return { shouldConfirm, notes: [isKnown ? read : `${read}; write true or false`] };
};

type RetryChildParams = {
  readonly raw: RecordValue;
  readonly slot: number;
  readonly retryOf: string;
};

const retryChild = ({ raw, slot, retryOf }: RetryChildParams): ChildOutcome => {
  const browser = browserAddressOf({ value: raw['browser'] });
  if (browser === 'invalid') {
    return browserRefusalOf({ slot });
  }
  const ignored = RETRY_EXCLUSIVE_KEYS.filter((key) => {
    const value = raw[key];
    return value !== undefined && value !== null && value !== '';
  });
  const task = clippedTextOf({ value: raw['task'], max: DELEGATE_TASK_CHARS });
  const given = clippedTextOf({ value: raw['reason'], max: DELEGATE_REASON_CHARS });
  const confirm = confirmFlagOf({ value: raw['confirm'], slot });
  const notes = [
    ...(ignored.length === 0
      ? []
      : [
          `child ${slot + 1}: a continue keeps the agent's role, folder and push setting, so ${ignored.map((key) => `"${key}"`).join(', ')} ${ignored.length === 1 ? 'was' : 'were'} ignored; the agent was continued with your "task"`,
        ]),
    ...confirm.notes,
  ];
  return {
    kind: 'ok',
    child: {
      role: null,
      title: null,
      ...delegateCardWordsOf({ raw }),
      task: task ?? '',
      reason: given ?? DELEGATE_CONTINUE_REASON,
      roleReason: null,
      provider: clippedTextOf({ value: raw['provider'], max: DELEGATE_FIELD_CHARS }),
      model: clippedTextOf({ value: raw['model'], max: DELEGATE_FIELD_CHARS }),
      ...specEffortOf({ value: raw['effort'] }),
      modelReason: modelReasonOf({ value: raw['modelReason'] }),
      taskType: null,
      difficulty: null,
      doneWhen: null,
      expected: null,
      artifactIds: [],
      ...attachmentNamesOf({ value: raw['attachments'] }),
      mount: null,
      revises: null,
      changeFrom: [],
      publish: null,
      facts: [],
      decisions: [],
      forQuestion: null,
      retryOf,
      replaces: null,
      shouldConfirm: confirm.shouldConfirm,
      isMergeAsked: false,
      isUserAsked: raw['userAsked'] === true,
      step: null,
      ...(browser !== null && { browser, ...saveOf({ value: raw['save'] }) }),
      ...(notes.length > 0 && { notes }),
    },
  };
};

type BranchParams = {
  readonly value: unknown;
};

type BranchOutcome =
  Readonly<{ kind: 'ok'; branch: string | null }> | Readonly<{ kind: 'invalid' }>;

const branchOf = ({ value }: BranchParams): BranchOutcome => {
  if (value === undefined || value === null || value === '') {
    return { kind: 'ok', branch: null };
  }
  const branch = typeof value === 'string' ? value.trim() : '';
  return isNamedBranch({ branch }) ? { kind: 'ok', branch } : { kind: 'invalid' };
};

const parseChild = ({ raw, slot }: ChildParams): ChildOutcome => {
  if (!isRecord(raw)) {
    return refuse({ slot, code: 'spec_invalid', message: `child ${slot + 1} is not an object` });
  }
  const revises = reviseOf({ value: raw['revises'] });
  if (revises === 'invalid') {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `child ${slot + 1}: write it as ${DELEGATE_REVISES_SHAPE}, with the artifact id and the version from the artifacts list`,
    });
  }
  const asked = branchOf({ value: raw['branch'] });
  if (asked.kind === 'invalid') {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `child ${slot + 1}: "branch" must be a valid git branch name`,
    });
  }
  const { branch } = asked;
  const retryOf = clippedTextOf({ value: raw['retryOf'], max: DELEGATE_FIELD_CHARS });
  if (retryOf !== null && revises === null && branch !== null) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `child ${slot + 1}: a continued agent keeps its folder and its branch. For work on ${branch} send a new child with "replaces":"${retryOf}" and "branch":"${branch}"`,
    });
  }
  if (retryOf !== null && revises === null) {
    return retryChild({ raw, slot, retryOf });
  }
  const publish = parseDelegatePublish({ value: raw['publish'] });
  if (publish === 'invalid') {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `child ${slot + 1}: publish needs a mode of push or force`,
    });
  }
  const browser = browserAddressOf({ value: raw['browser'] });
  if (browser === 'invalid') {
    return browserRefusalOf({ slot });
  }
  const rawRole = raw['role'];
  const exactRole = parseAutoDelegationRole({ role: rawRole });
  const hasRole = rawRole !== undefined && rawRole !== null && rawRole !== '';
  const nearestRole =
    hasRole && exactRole === null ? nearestAutoDelegationRole({ role: rawRole }) : null;
  const named = exactRole ?? nearestRole;
  const isMovedToScout =
    browser !== null && revises === null && named !== null && named !== 'scout';
  const role = isMovedToScout
    ? DELEGATE_FALLBACK_ROLE
    : (named ?? (revises === null ? DELEGATE_FALLBACK_ROLE : null));
  const task = clippedTextOf({ value: raw['task'], max: DELEGATE_TASK_CHARS });
  if (revises === null && task === null) {
    return refuse({ slot, code: 'spec_invalid', message: `child ${slot + 1} needs a task` });
  }
  const givenReason = clippedTextOf({ value: raw['reason'], max: DELEGATE_REASON_CHARS });
  const reason =
    givenReason ?? (revises === null ? DELEGATE_DEFAULT_REASON : DELEGATE_REVISE_REASON);
  const confirm = confirmFlagOf({ value: raw['confirm'], slot });
  const notes = [
    ...(isMovedToScout
      ? [`child ${slot + 1}: only a scout works in the browser, so it was started as a scout`]
      : []),
    ...(hasRole && role !== null && rawRole !== role && !isMovedToScout
      ? [`child ${slot + 1}: "${String(rawRole)}" is not a job, so it was started as ${role}`]
      : []),
    ...(!hasRole && named === null && role !== null
      ? [
          `child ${slot + 1}: no job was given, so it was started as ${role}, which reads and hands over`,
        ]
      : []),
    ...confirm.notes,
  ];
  return {
    kind: 'ok',
    child: {
      role,
      title: titleOf({ value: raw['title'] }),
      ...delegateCardWordsOf({ raw }),
      task: task ?? '',
      reason,
      roleReason: clippedTextOf({ value: raw['roleReason'], max: DELEGATE_REASON_CHARS }),
      provider: clippedTextOf({ value: raw['provider'], max: DELEGATE_FIELD_CHARS }),
      model: clippedTextOf({ value: raw['model'], max: DELEGATE_FIELD_CHARS }),
      ...specEffortOf({ value: raw['effort'] }),
      modelReason: modelReasonOf({ value: raw['modelReason'] }),
      taskType: clippedTextOf({ value: raw['taskType'], max: DELEGATE_FIELD_CHARS }),
      difficulty: clippedTextOf({
        value: raw['weight'] ?? raw['difficulty'],
        max: DELEGATE_FIELD_CHARS,
      }),
      doneWhen: clippedTextOf({ value: raw['doneWhen'], max: DELEGATE_FIELD_CHARS }),
      expected: clippedTextOf({ value: raw['expected'], max: DELEGATE_FIELD_CHARS }),
      artifactIds: listOf({ value: raw['artifacts'] }),
      ...attachmentNamesOf({ value: raw['attachments'] }),
      mount: clippedTextOf({ value: raw['area'] ?? raw['mount'], max: DELEGATE_FIELD_CHARS }),
      ...(branch !== null && revises === null && { branch }),
      revises,
      changeFrom: listOf({ value: raw['changeFrom'] }),
      publish,
      facts: listOf({ value: raw['facts'] }).slice(0, AUTO_FACTS_MOUNTS_MAX),
      decisions: listOf({ value: raw['decisions'] }),
      forQuestion: clippedTextOf({ value: raw['forQuestion'], max: DELEGATE_FIELD_CHARS }),
      retryOf: null,
      replaces: clippedTextOf({ value: raw['replaces'], max: DELEGATE_FIELD_CHARS }),
      shouldConfirm: confirm.shouldConfirm,
      isMergeAsked: raw['merge'] === true,
      isUserAsked: raw['userAsked'] === true,
      isMore: raw['more'] === true,
      step: clippedTextOf({ value: raw['step'], max: DELEGATE_FIELD_CHARS }),
      ...(browser !== null && revises === null && { browser, ...saveOf({ value: raw['save'] }) }),
      ...(notes.length > 0 && { notes }),
    },
  };
};

type SaveParams = {
  readonly value: unknown;
};

const saveOf = ({ value }: SaveParams): Pick<DelegateChildSpec, 'save'> => {
  const save = clippedTextOf({ value, max: DELEGATE_FIELD_CHARS });
  return save === null ? {} : { save };
};

type AttachmentNamesParams = {
  readonly value: unknown;
};

const attachmentNamesOf = ({
  value,
}: AttachmentNamesParams): { readonly attachmentNames?: ReadonlyArray<string> } => {
  return Array.isArray(value) ? { attachmentNames: listOf({ value }) } : {};
};

type JsonParams = {
  readonly text: string;
};

const parseJson = ({ text }: JsonParams): unknown => {
  const candidate = text
    .trim()
    .replace(/^```[a-z]*\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  for (const attempt of [candidate, repairedJsonOf({ value: candidate })]) {
    try {
      return JSON.parse(attempt);
    } catch {
      continue;
    }
  }
  return undefined;
};

type HashParams = {
  readonly children: ReadonlyArray<DelegateChildSpec>;
};

export const hashDelegateChildren = ({ children }: HashParams): string =>
  sha256Hex(
    JSON.stringify(
      children.map((child) => [
        child.role,
        child.task,
        child.reason,
        child.provider,
        child.model,
        child.effort,
        child.taskType,
        child.difficulty,
        child.doneWhen,
        child.expected,
        child.artifactIds,
        ...(child.attachmentNames === undefined ? [] : [['attachments', child.attachmentNames]]),
        child.mount,
        child.revises === null ? null : [child.revises.artifactId, child.revises.expectedRevision],
        child.changeFrom,
        child.publish === null ? null : [child.publish.mode, child.publish.reviewerReportId, false],
        child.retryOf,
        ...(child.isMore === true ? [['more', true]] : []),
        ...(child.facts.length > 0 ? [child.facts] : []),
        ...(child.decisions.length > 0 ? [child.decisions] : []),
        ...(child.forQuestion === null ? [] : [['forQuestion', child.forQuestion]]),
        ...(child.title === null ? [] : [['title', child.title]]),
        ...(child.goal === undefined ? [] : [['goal', child.goal]]),
        ...(child.outline === undefined ? [] : [['outline', child.outline]]),
        ...(child.replaces === null ? [] : [['replaces', child.replaces]]),
        ...(child.roleReason === null ? [] : [['roleReason', child.roleReason]]),
        ...(child.modelReason === null ? [] : [['modelReason', child.modelReason]]),
        ...(child.shouldConfirm ? [['confirm', true]] : []),
        ...(child.isMergeAsked ? [['merge', true]] : []),
        ...(child.isUserAsked ? [['userAsked', true]] : []),
        ...(child.step === null ? [] : [['step', child.step]]),
        ...(child.browser === undefined ? [] : [['browser', child.browser]]),
        ...(child.save === undefined ? [] : [['save', child.save]]),
        ...(child.branch === undefined ? [] : [['branch', child.branch]]),
      ]),
    ),
  );

export const parseDelegateSpec = ({ text }: JsonParams): DelegateSpecOutcome => {
  const parsed = parseJson({ text });
  const entries = delegateChildListOf({ value: parsed });
  if (entries === null) {
    return {
      kind: 'refused',
      code: 'spec_invalid',
      message: 'the spec is not a JSON object with a children list',
      perChild: [],
    };
  }
  const children: DelegateChildSpec[] = [];
  const slots: number[] = [];
  const perChild: DelegateChildRefusal[] = [];
  for (const [slot, raw] of entries.entries()) {
    const outcome = parseChild({ raw: delegateChildKeysOf({ raw }), slot });
    if (outcome.kind === 'ok') {
      children.push(outcome.child);
      slots.push(slot);
      continue;
    }
    perChild.push(outcome.refusal);
  }
  const first = perChild[0];
  if (first !== undefined && children.length === 0) {
    return { kind: 'refused', code: first.code, message: first.message, perChild };
  }
  return {
    kind: 'ok',
    children,
    slots,
    refused: perChild,
    hash: hashDelegateChildren({ children }),
  };
};
