import type { CloneHostKey } from '../../lib/repoClone/repoCloneTypes';
import { CLONE_FORMS } from './cloneForms';
import { CLONE_HOSTS } from './cloneHosts';
import type { CloneFailure } from './cloneFailureTypes';
import { isWindows } from '../../platform/isWindows';

const LOGIN_STEPS = {
  github: 'Run gh auth login in a terminal, then clone again.',
  gitlab: 'Run glab auth login in a terminal, then clone again.',
  bitbucket: 'Sign in to Bitbucket with git in a terminal, then clone again.',
} as const satisfies Record<CloneHostKey, string>;

type Params = {
  readonly failure: CloneFailure;
};

type HostParams = {
  readonly host: CloneHostKey | null;
};

const cloneHostLabelOf = ({ host }: HostParams): string =>
  CLONE_HOSTS.find((option) => option.key === host)?.label ?? 'the host';

export const cloneFailureLine = ({ failure }: Params): string => {
  const label = cloneHostLabelOf({ host: failure.host });
  switch (failure.kind) {
    case 'unknown_source':
      return `That isn't a repository address. ${CLONE_FORMS}`;
    case 'destination_not_empty':
      return `${failure.destination} already exists and no folder is ever overwritten. Pick another name.`;
    case 'destination_not_a_folder':
      return `${failure.destination} can't hold a clone. Use a folder path that starts with ${isWindows() ? '~\\ or C:\\' : '~/ or /'}.`;
    case 'network':
      return `Couldn't reach ${label}. Check your connection, then retry.`;
    case 'auth_refused':
    case 'not_found':
      return failure.host === null
        ? failure.message
        : `${label} shows no such repository: it's private, or it isn't there. ${LOGIN_STEPS[failure.host]}`;
    case 'failed':
      return failure.message;
    default: {
      const unreachable: never = failure.kind;
      return unreachable;
    }
  }
};
