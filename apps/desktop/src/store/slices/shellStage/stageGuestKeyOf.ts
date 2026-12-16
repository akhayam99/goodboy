const GUEST_KINDS: ReadonlyArray<string> = ['terminal', 'browser'];

type Params = {
  readonly key: string;
};

export const stageGuestKeyOf = ({ key }: Params): boolean => {
  const [kind] = key.split(':');
  return kind !== undefined && GUEST_KINDS.includes(kind);
};
