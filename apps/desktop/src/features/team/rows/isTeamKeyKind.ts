type Params = {
  readonly kind: string | null;
};

const KEY_KINDS: ReadonlySet<string> = new Set([
  'auth',
  'no_token',
  'credential',
  'secret',
  'scope',
]);

export const isTeamKeyKind = ({ kind }: Params): boolean => kind !== null && KEY_KINDS.has(kind);
