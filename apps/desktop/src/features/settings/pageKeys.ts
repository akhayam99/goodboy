import type { OverrideSettings } from '@goodboy/types';
import type { PlanPage } from './components/SettingsStudio/workspacePages';

export type WorkspaceSettingField =
  | 'branchPrefix'
  | 'branchTemplate'
  | 'attribution'
  | 'parallelAgents'
  | 'verbosity'
  | 'afterMerge'
  | 'replyVoice'
  | 'replyStyleNote'
  | 'replyTemplateFixed'
  | 'replyTemplateNoChange'
  | 'resolveOnGithub'
  | 'editPostedReply'
  | 'resolveCommitStyle'
  | 'permissionMode'
  | 'roles'
  | 'aboutWork'
  | 'workingRules'
  | 'explainMore'
  | 'workflowRules';

export const FIELD_PAGE: Readonly<Record<WorkspaceSettingField, PlanPage>> = {
  parallelAgents: 'general',
  verbosity: 'general',
  branchPrefix: 'branches',
  branchTemplate: 'branches',
  afterMerge: 'branches',
  replyVoice: 'review-replies',
  replyStyleNote: 'review-replies',
  attribution: 'review-replies',
  replyTemplateFixed: 'review-replies',
  replyTemplateNoChange: 'review-replies',
  resolveOnGithub: 'review-replies',
  editPostedReply: 'review-replies',
  resolveCommitStyle: 'review-replies',
  permissionMode: 'general',
  roles: 'profile',
  aboutWork: 'profile',
  workingRules: 'profile',
  explainMore: 'profile',
  workflowRules: 'general',
};

type OverrideOwner =
  | { readonly kind: 'field'; readonly field: WorkspaceSettingField }
  | { readonly kind: 'providers' };

const OVERRIDE_OWNER: Readonly<Record<keyof OverrideSettings, OverrideOwner>> = {
  defaultBranchPrefix: { kind: 'field', field: 'branchPrefix' },
  defaultBranchTemplate: { kind: 'field', field: 'branchTemplate' },
  attributionFooter: { kind: 'field', field: 'attribution' },
  parallelAgents: { kind: 'field', field: 'parallelAgents' },
  defaultVerbosity: { kind: 'field', field: 'verbosity' },
  afterMerge: { kind: 'field', field: 'afterMerge' },
  replyVoice: { kind: 'field', field: 'replyVoice' },
  replyStyleNote: { kind: 'field', field: 'replyStyleNote' },
  replyTemplateFixed: { kind: 'field', field: 'replyTemplateFixed' },
  replyTemplateNoChange: { kind: 'field', field: 'replyTemplateNoChange' },
  resolveOnGithub: { kind: 'field', field: 'resolveOnGithub' },
  resolveCommitStyle: { kind: 'field', field: 'resolveCommitStyle' },
  defaultProviderId: { kind: 'providers' },
  providerBindings: { kind: 'providers' },
  taskModels: { kind: 'providers' },
  roleModels: { kind: 'providers' },
  providerPool: { kind: 'providers' },
  workflowRules: { kind: 'field', field: 'workflowRules' },
  modelWeights: { kind: 'providers' },
};

export const isWorkspaceOwnedOverride = (key: string): key is keyof OverrideSettings =>
  Object.entries(OVERRIDE_OWNER).some(
    ([candidate, owner]) => candidate === key && owner.kind === 'field',
  );

type FieldKeyParams = {
  readonly field: WorkspaceSettingField;
};

export const overrideKeyOfField = ({ field }: FieldKeyParams): keyof OverrideSettings | null => {
  const match = Object.entries(OVERRIDE_OWNER).find(
    ([, owner]) => owner.kind === 'field' && owner.field === field,
  );
  const key = match?.[0];
  return key !== undefined && isWorkspaceOwnedOverride(key) ? key : null;
};

const FIELDS = Object.keys(FIELD_PAGE).filter((key): key is WorkspaceSettingField =>
  Object.hasOwn(FIELD_PAGE, key),
);

export const pageKeys = ({
  page,
}: {
  readonly page: PlanPage;
}): ReadonlyArray<WorkspaceSettingField> => FIELDS.filter((field) => FIELD_PAGE[field] === page);
