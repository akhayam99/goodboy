type Params = {
  readonly message: string;
};

const LOST_SESSION_PATTERNS = [
  /no conversation found with session id/i,
  /session not found/i,
] satisfies ReadonlyArray<RegExp>;

export const isLostSessionError = ({ message }: Params): boolean =>
  LOST_SESSION_PATTERNS.some((pattern) => pattern.test(message));
