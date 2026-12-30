import type { TeamFailure } from '../../../store/slices/team/state';

type Params = {
  readonly kind: string;
};

const KEY_KINDS: ReadonlySet<string> = new Set(['auth', 'no_token', 'scope']);
const MAC_KINDS: ReadonlySet<string> = new Set(['credential', 'secret']);

export const teamFailureOf = ({ kind }: Params): TeamFailure => {
  if (KEY_KINDS.has(kind)) {
    return 'key';
  }
  return MAC_KINDS.has(kind) ? 'mac' : 'away';
};
