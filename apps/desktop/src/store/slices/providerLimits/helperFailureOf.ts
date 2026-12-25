import type {
  HelperFailure,
  ProviderOut,
} from '../../../features/providers/failure/providerFailureTypes';
import { providersOutLineOf } from '../../../features/providers/failure/providersOutLineOf';
import { redactSecrets } from '../../../shared/utils/redactSecrets';
import { attemptFailureOf } from './attemptFailureOf';
import { helperOutageOf } from './helperOutageOf';
import type { HelperChainParams } from './helperPoolTypes';
import { helperProvidersOf } from './helperProvidersOf';

export const helperFailureOf = ({ first, attempts, ...pool }: HelperChainParams): HelperFailure => {
  const failures = attempts.map((attempt) => attemptFailureOf({ attempt }));
  const tried = new Map(failures.map((failure) => [failure.providerId, failure] as const));
  const known = [first.providerId, ...tried.keys(), ...helperProvidersOf(pool)];
  const outs = [...new Set(known)].flatMap((providerId): ReadonlyArray<ProviderOut> => {
    const out = tried.get(providerId) ?? helperOutageOf({ ...pool, providerId });
    return out === null ? [] : [out];
  });
  const detail = [...new Set(failures.map(({ raw }) => raw))]
    .filter((raw) => raw !== '')
    .join('\n');
  return {
    providerId: outs[0]?.providerId ?? first.providerId,
    cause: outs[0]?.cause ?? { kind: 'other' },
    line: providersOutLineOf({ outs }),
    detail: detail === '' ? null : redactSecrets({ text: detail }),
  };
};
