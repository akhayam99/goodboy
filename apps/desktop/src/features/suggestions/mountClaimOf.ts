import type { MountId } from '@goodboy/types';
import type { SessionSuggestion } from './types';

type Params = {
  readonly suggestion: SessionSuggestion;
};

export type MountClaim = {
  readonly mountId: MountId;
  readonly actionId: string;
  readonly word: string;
};

export const mountClaimOf = ({ suggestion }: Params): MountClaim | null => {
  if (suggestion.kind === 'rebase-project') {
    const target = suggestion.payload.targets[0];
    return target === undefined
      ? null
      : { mountId: target.mountId, actionId: 'diff.rebase', word: 'Rebasing' };
  }
  if (suggestion.kind === 'push-branch') {
    return { mountId: suggestion.payload.mountId, actionId: 'diff.push', word: 'Pushing' };
  }
  return null;
};
