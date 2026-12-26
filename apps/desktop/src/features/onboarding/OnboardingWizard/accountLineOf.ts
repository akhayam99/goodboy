import type { AuthReason } from '../../providers/providers';

type Params = {
  readonly identity: string | null;
  readonly plan: string | null;
  readonly reason: AuthReason | null;
};

export const accountLineOf = ({ identity, plan, reason }: Params): string | null => {
  if (reason?.kind === 'no_status') {
    return "It can't say who is signed in";
  }
  const parts = [identity, plan === null ? null : `${plan} plan`].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(', ');
};
