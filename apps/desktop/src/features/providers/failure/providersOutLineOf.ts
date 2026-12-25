import type { ProviderId } from '@goodboy/types';
import { formatLimitReset } from '../limits/formatLimitReset';
import { PROVIDER_LABEL } from '../providerLabel';
import { providerFailureLineOf } from './providerFailureLineOf';
import type { ProviderOut } from './providerFailureTypes';

type Params = {
  readonly outs: ReadonlyArray<ProviderOut>;
  readonly nowMs?: number;
};

type NamesParams = {
  readonly providerIds: ReadonlyArray<ProviderId>;
};

type Return = Readonly<{
  providerId: ProviderId;
  resetAtMs: number;
}>;

const labelsInLine = ({ providerIds }: NamesParams): string => {
  const names = providerIds.map((providerId) => PROVIDER_LABEL[providerId]);
  const last = names[names.length - 1] ?? '';
  return names.length < 2 ? last : `${names.slice(0, -1).join(', ')} and ${last}`;
};

const firstReturnOf = ({ outs }: Pick<Params, 'outs'>): Return | null =>
  outs
    .flatMap(({ providerId, cause }): ReadonlyArray<Return> =>
      cause.kind === 'usage_limit' && cause.resetAtMs !== undefined
        ? [{ providerId, resetAtMs: cause.resetAtMs }]
        : [],
    )
    .reduce<Return | null>(
      (first, next) => (first === null || next.resetAtMs < first.resetAtMs ? next : first),
      null,
    );

const TOGETHER = {
  usage_limit: 'are at their limit.',
  timeout: 'took too long to answer.',
} as const;

const togetherOf = ({ outs }: Pick<Params, 'outs'>): string | null => {
  const kind = outs[0]?.cause.kind;
  if (outs.length < 2 || (kind !== 'usage_limit' && kind !== 'timeout')) {
    return null;
  }
  const isShared = ({ cause }: ProviderOut): boolean =>
    cause.kind === kind && !(cause.kind === 'usage_limit' && cause.isOutOfCredit === true);
  return outs.every((out) => isShared(out))
    ? `${labelsInLine({ providerIds: outs.map(({ providerId }) => providerId) })} ${TOGETHER[kind]}`
    : null;
};

export const providersOutLineOf = ({ outs, nowMs = Date.now() }: Params): string => {
  const together = togetherOf({ outs });
  if (together === null) {
    return outs
      .map(({ cause, providerId, reason }) =>
        providerFailureLineOf({ cause, providerId, hasReason: reason !== null, nowMs }),
      )
      .join(' ');
  }
  const first = firstReturnOf({ outs });
  if (first === null) {
    return together;
  }
  const at = formatLimitReset({ iso: new Date(first.resetAtMs).toISOString(), nowMs });
  return `${together} ${PROVIDER_LABEL[first.providerId]} is back at ${at}.`;
};
