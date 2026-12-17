export const AUTO_REFUSAL_CODES = [
  'request_conflict',
  'depth_cap',
  'substep_cap',
  'empty_batch',
  'budget',
  'already_yielded',
  'not_deciding',
  'tree_stopped',
  'generation_changed',
  'not_owner',
  'artifact_unknown',
  'stale_revision',
  'artifact_consumed',
  'artifact_discarded',
  'artifact_busy',
  'artifact_revising',
  'artifact_unapproved',
  'approval_refused',
  'plan_input_missing',
  'role_mismatch',
  'tree_busy',
  'spec_invalid',
  'role_unknown',
  'no_provider',
  'provider_unproven',
  'mount_missing',
  'mount_ambiguous',
  'mount_elsewhere',
  'delegation_unknown',
  'question_unknown',
  'not_paused',
  'no_run',
  'retry_unavailable',
  'role_lacks_shell',
  'role_narrower',
  'crew_too_big',
  'second_not_ok',
  'review_small',
  'return_limit',
  'task_rebrief_limit',
  'same_brief_relaunch',
  'not_returned',
  'message_limit',
  'not_running',
  'check_pending',
  'held',
  'edit_too_big',
  'edit_refused',
] as const;

export type AutoRefusalCode = (typeof AUTO_REFUSAL_CODES)[number];

export const AUTO_MOUNTED_CODE = 'mounted';

type MountedCodeParams = {
  readonly code: string;
};

export const isAutoMountedCode = ({ code }: MountedCodeParams): boolean =>
  code === AUTO_MOUNTED_CODE;

export const AUTO_NOTED_CODE = 'noted';

type NoteCodeParams = {
  readonly code: string;
};

export const isAutoNoteCode = ({ code }: NoteCodeParams): boolean =>
  code === AUTO_MOUNTED_CODE || code === AUTO_NOTED_CODE;
