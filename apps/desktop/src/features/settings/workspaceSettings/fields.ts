import { DEFAULT_BRANCH_TEMPLATE } from '@goodboy/core/slug';
import {
  AFTER_MERGE_RULES,
  DEFAULT_WORKFLOW_RULES,
  parseWorkflowRulesText,
  REPLY_VOICES,
  RESOLVE_COMMIT_STYLES,
  type OverrideSettings,
  type WorkflowRules,
} from '@goodboy/types';
import { DEFAULT_AFTER_MERGE_RULE } from '../../../store/slices/branch-cleanup';
import { DEFAULT_MODE_COPY } from '../../../shared/copy/defaultModeCopy';
import { DEFAULT_PERMISSION_MODE, MODE_COPY, PICKER_MODES } from '../../../shared/copy/modeCopy';
import { EDIT_POSTED_REPLY_OFF, EDIT_POSTED_REPLY_ON } from '../../resolve/editPostedReplySetting';
import {
  REPLY_SETTINGS_DEFAULT,
  REPLY_TEMPLATE_FIXED_DEFAULT,
  REPLY_TEMPLATE_NO_CHANGE_DEFAULT,
} from '../../resolve/replySettings';
import { COMMIT_STYLE_LABEL, REPLY_TONE_LABEL, VOICE_LABEL } from '../../resolve/replySettingsCopy';
import { joinInstructions } from '../../../shared/utils/joinInstructions';
import { NAMES } from '../../../shared/utils/names';
import { DEFAULT_RUN_LIMIT_USD } from '../../../store/slices/workflows/runLimit/DEFAULT_RUN_LIMIT_USD';
import { AFTER_MERGE_SHORT_LABEL } from '../../../shared/utils/afterMergeCopy';
import { canonicalWorkflowRules, workflowRulesSummary } from '../../workflows/workflowRulesCopy';
import { FIELD_PAGE, type WorkspaceSettingField } from '../pageKeys';
import { DEFAULT_BRANCH_PREFIX } from '../settings';
import { VERBOSITY_LABEL, VERBOSITY_LEVELS } from '../verbosity';
import type { PlanPage } from './planPages';
import type { WorkspaceSettingsSnapshot, WorkspaceSettingsWrite } from './snapshot';

export type FieldValue = string | boolean | ReadonlyArray<string>;

export type WorkspaceFieldDef = {
  readonly id: WorkspaceSettingField;
  readonly page: PlanPage;
  readonly label: string;
  readonly fallback: FieldValue;
  readonly options: ReadonlyArray<string> | null;
  readonly stored: (snapshot: WorkspaceSettingsSnapshot) => FieldValue | null;
  readonly display: (value: FieldValue) => string;
  readonly write: (value: FieldValue | null) => Partial<WorkspaceSettingsWrite>;
};

type TypedDef<Value extends FieldValue> = {
  readonly id: WorkspaceSettingField;
  readonly label: string;
  readonly fallback: Value;
  readonly options?: ReadonlyArray<string>;
  readonly parse: (value: FieldValue) => Value | null;
  readonly stored: (snapshot: WorkspaceSettingsSnapshot) => Value | null;
  readonly display: (value: Value) => string;
  readonly write: (value: Value | null) => Partial<WorkspaceSettingsWrite>;
};

const ONE_LINE_LIMIT = 40;

const oneLine = (text: string): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat === '') {
    return 'None';
  }
  return flat.length > ONE_LINE_LIMIT ? `${flat.slice(0, ONE_LINE_LIMIT - 1)}…` : flat;
};

const onOff = (value: boolean): string => (value ? 'On' : 'Off');

const listText = (value: ReadonlyArray<string>): string =>
  value.length === 0 ? 'None' : value.join(', ');

const asText = (value: FieldValue): string | null => (typeof value === 'string' ? value : null);

const asFlag = (value: FieldValue): boolean | null => (typeof value === 'boolean' ? value : null);

const asList = (value: FieldValue): ReadonlyArray<string> | null =>
  typeof value === 'string' || typeof value === 'boolean' ? null : value;

const oneOf =
  <Option extends string>(options: ReadonlyArray<Option>) =>
  (value: FieldValue): Option | null =>
    options.find((option) => option === value) ?? null;

const textOrNull = (value: string | null | undefined): string | null =>
  value == null || value.trim() === '' ? null : value;

type ListParams = {
  readonly labels: ReadonlyArray<string>;
};

const listOrNull = ({ labels }: ListParams): ReadonlyArray<string> | null =>
  labels.length === 0 ? null : labels;

const erase = <Value extends FieldValue>(def: TypedDef<Value>): WorkspaceFieldDef => ({
  id: def.id,
  page: FIELD_PAGE[def.id],
  label: def.label,
  fallback: def.fallback,
  options: def.options ?? null,
  stored: def.stored,
  display: (value) => {
    const parsed = def.parse(value);
    return parsed === null ? '' : def.display(parsed);
  },
  write: (value) => {
    if (value === null) {
      return def.write(null);
    }
    const parsed = def.parse(value);
    return parsed === null ? {} : def.write(parsed);
  },
});

const override = <Key extends keyof OverrideSettings>(
  key: Key,
  value: OverrideSettings[Key],
): Partial<WorkspaceSettingsWrite> => ({ overrides: { [key]: value } });

const RUN_DEFAULTS: WorkflowRules = {
  ...DEFAULT_WORKFLOW_RULES,
  spendLimitUsd: DEFAULT_RUN_LIMIT_USD,
};

type RulesParams = {
  readonly rules: WorkflowRules;
};

const runRulesText = ({ rules }: RulesParams): string =>
  canonicalWorkflowRules({ rules: { ...rules, standingGuidance: '' } });

const WORKSPACE_FIELDS: ReadonlyArray<WorkspaceFieldDef> = [
  erase({
    id: 'branchPrefix',
    label: 'Branch prefix',
    fallback: DEFAULT_BRANCH_PREFIX,
    parse: asText,
    stored: ({ overrides }) => overrides?.defaultBranchPrefix ?? null,
    display: (value) => value,
    write: (value) => override('defaultBranchPrefix', value),
  }),
  erase({
    id: 'branchTemplate',
    label: 'Name of a new branch',
    fallback: DEFAULT_BRANCH_TEMPLATE,
    parse: asText,
    stored: ({ overrides }) => textOrNull(overrides?.defaultBranchTemplate),
    display: (value) => value,
    write: (value) =>
      override('defaultBranchTemplate', value === DEFAULT_BRANCH_TEMPLATE ? null : value),
  }),
  erase({
    id: 'attribution',
    label: NAMES.signReplies,
    fallback: true,
    parse: asFlag,
    stored: ({ overrides }) => overrides?.attributionFooter ?? null,
    display: onOff,
    write: (value) => override('attributionFooter', value),
  }),
  erase({
    id: 'verbosity',
    label: NAMES.replyLength,
    fallback: 'normal',
    options: VERBOSITY_LEVELS,
    parse: oneOf(VERBOSITY_LEVELS),
    stored: ({ overrides }) => overrides?.defaultVerbosity ?? null,
    display: (value) => VERBOSITY_LABEL[value],
    write: (value) => override('defaultVerbosity', value),
  }),
  erase({
    id: 'afterMerge',
    label: 'After the pull request merges',
    fallback: DEFAULT_AFTER_MERGE_RULE,
    options: AFTER_MERGE_RULES,
    parse: oneOf(AFTER_MERGE_RULES),
    stored: ({ overrides }) => overrides?.afterMerge ?? null,
    display: (value) => AFTER_MERGE_SHORT_LABEL[value],
    write: (value) => override('afterMerge', value),
  }),
  erase({
    id: 'replyVoice',
    label: REPLY_TONE_LABEL,
    fallback: REPLY_SETTINGS_DEFAULT.voice,
    options: REPLY_VOICES,
    parse: oneOf(REPLY_VOICES),
    stored: ({ overrides }) => overrides?.replyVoice ?? null,
    display: (value) => VOICE_LABEL[value],
    write: (value) => override('replyVoice', value),
  }),
  erase({
    id: 'replyStyleNote',
    label: 'Style note',
    fallback: '',
    parse: asText,
    stored: ({ overrides }) => textOrNull(overrides?.replyStyleNote),
    display: oneLine,
    write: (value) => override('replyStyleNote', textOrNull(value)),
  }),
  erase({
    id: 'replyTemplateFixed',
    label: 'When fixed',
    fallback: REPLY_TEMPLATE_FIXED_DEFAULT,
    parse: asText,
    stored: ({ overrides }) => textOrNull(overrides?.replyTemplateFixed),
    display: oneLine,
    write: (value) => override('replyTemplateFixed', textOrNull(value)),
  }),
  erase({
    id: 'replyTemplateNoChange',
    label: 'When not changing',
    fallback: REPLY_TEMPLATE_NO_CHANGE_DEFAULT,
    parse: asText,
    stored: ({ overrides }) => textOrNull(overrides?.replyTemplateNoChange),
    display: oneLine,
    write: (value) => override('replyTemplateNoChange', textOrNull(value)),
  }),
  erase({
    id: 'resolveOnGithub',
    label: NAMES.resolveTheThread,
    fallback: REPLY_SETTINGS_DEFAULT.resolveOnGithub,
    parse: asFlag,
    stored: ({ overrides }) => overrides?.resolveOnGithub ?? null,
    display: onOff,
    write: (value) => override('resolveOnGithub', value),
  }),
  erase({
    id: 'editPostedReply',
    label: NAMES.updateReplyAfterSquash,
    fallback: true,
    parse: asFlag,
    stored: ({ editPostedReply }) => (editPostedReply === null ? null : editPostedReply !== '0'),
    display: onOff,
    write: (value) => ({
      editPostedReply: value === false ? EDIT_POSTED_REPLY_OFF : EDIT_POSTED_REPLY_ON,
    }),
  }),
  erase({
    id: 'resolveCommitStyle',
    label: 'A fix for a comment lands as',
    fallback: REPLY_SETTINGS_DEFAULT.commitStyle,
    options: RESOLVE_COMMIT_STYLES,
    parse: oneOf(RESOLVE_COMMIT_STYLES),
    stored: ({ overrides }) => overrides?.resolveCommitStyle ?? null,
    display: (value) => COMMIT_STYLE_LABEL[value],
    write: (value) => override('resolveCommitStyle', value),
  }),
  erase({
    id: 'permissionMode',
    label: DEFAULT_MODE_COPY.label,
    fallback: DEFAULT_PERMISSION_MODE,
    parse: oneOf(PICKER_MODES),
    stored: ({ permissionMode }) => permissionMode,
    display: (value) => MODE_COPY[value].label,
    write: (value) => ({ permissionMode: value ?? DEFAULT_PERMISSION_MODE }),
  }),
  erase({
    id: 'roles',
    label: NAMES.yourJob,
    fallback: [],
    parse: asList,
    stored: ({ profile }) => listOrNull({ labels: profile.roles }),
    display: listText,
    write: (value) => ({ profile: { roles: value ?? [] } }),
  }),
  erase({
    id: 'aboutWork',
    label: 'What you work on',
    fallback: '',
    parse: asText,
    stored: ({ profile }) => textOrNull(profile.aboutWork),
    display: oneLine,
    write: (value) => ({ profile: { aboutWork: textOrNull(value) } }),
  }),
  erase({
    id: 'explainMore',
    label: 'Explain more about',
    fallback: [],
    parse: asList,
    stored: ({ profile }) => listOrNull({ labels: profile.explainMore }),
    display: listText,
    write: (value) => ({ profile: { explainMore: value ?? [] } }),
  }),
  erase({
    id: 'workflowRules',
    label: NAMES.runs,
    fallback: runRulesText({ rules: RUN_DEFAULTS }),
    parse: (value) =>
      typeof value === 'string' && parseWorkflowRulesText({ text: value }) !== null ? value : null,
    stored: ({ overrides }) =>
      overrides?.workflowRules == null ? null : runRulesText({ rules: overrides.workflowRules }),
    display: (value) =>
      workflowRulesSummary({ rules: parseWorkflowRulesText({ text: value }) ?? RUN_DEFAULTS }),
    write: (value) =>
      override('workflowRules', value === null ? null : parseWorkflowRulesText({ text: value })),
  }),
  erase({
    id: 'instructions',
    label: 'Instructions',
    fallback: '',
    parse: asText,
    stored: ({ overrides, profile }) =>
      textOrNull(
        joinInstructions({
          guidance: overrides?.workflowRules?.standingGuidance ?? '',
          workingRules: profile.workingRules,
        }),
      ),
    display: oneLine,
    write: (value) => ({ instructions: value ?? '' }),
  }),
];

export const sameValue = (left: FieldValue, right: FieldValue): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

export const fieldDef = ({
  field,
}: {
  readonly field: WorkspaceSettingField;
}): WorkspaceFieldDef => {
  const def = WORKSPACE_FIELDS.find((candidate) => candidate.id === field);
  if (def === undefined) {
    throw new Error(`no workspace setting field ${field}`);
  }
  return def;
};

export const effectiveValue = ({
  def,
  snapshot,
}: {
  readonly def: WorkspaceFieldDef;
  readonly snapshot: WorkspaceSettingsSnapshot;
}): FieldValue => def.stored(snapshot) ?? def.fallback;

export const isChanged = ({
  def,
  snapshot,
}: {
  readonly def: WorkspaceFieldDef;
  readonly snapshot: WorkspaceSettingsSnapshot;
}): boolean => {
  const stored = def.stored(snapshot);
  return stored !== null && !sameValue(stored, def.fallback);
};
