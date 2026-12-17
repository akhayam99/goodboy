import type { AutoRefusalCode } from '../refusals';

const LEAD_EVAL_DYING_CODES = [
  'provider_unproven',
  'role_lacks_shell',
  'role_narrower',
  'review_small',
  'crew_too_big',
  'same_brief_relaunch',
  'role_unknown',
  'role_mismatch',
  'depth_cap',
  'substep_cap',
  'not_paused',
  'tree_busy',
  'budget',
  'empty_batch',
  'mount_missing',
  'mount_ambiguous',
  'no_provider',
  'retry_unavailable',
  'stale_revision',
  'plan_input_missing',
] as const satisfies ReadonlyArray<AutoRefusalCode>;

type OutsideSafetyParams = {
  readonly code: AutoRefusalCode;
  readonly isBlockReadable: boolean;
};

export const isRefusalOutsideSafety = ({ code, isBlockReadable }: OutsideSafetyParams): boolean => {
  if (code === 'spec_invalid') {
    return isBlockReadable;
  }
  return LEAD_EVAL_DYING_CODES.some((dying) => dying === code);
};
