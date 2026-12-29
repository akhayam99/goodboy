import { toCommandError } from '../../../shared/lib/invokeCommand';

const REFUSED_KINDS: ReadonlySet<string> = new Set([
  'auth',
  'rate_limited',
  'not_found',
  'api',
  'no_token',
  'credential',
  'secret',
]);

type Params = {
  readonly error: unknown;
};

export const isSlackRefusal = ({ error }: Params): boolean =>
  REFUSED_KINDS.has(toCommandError(error).kind);
