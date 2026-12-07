import { formatUsd } from '@goodboy/ui';
import type { StartShape } from '../../store/slices/sessionDraft/state';

type AmountParams = {
  readonly usd: number | null;
};

export type AutoLimitKind = Exclude<StartShape, 'agent'>;

type KindParams = {
  readonly kind: AutoLimitKind;
};

const NO_LIMIT = 'No limit';

const LIMIT_NONE = 'Limit: none';

const NO_LIMIT_HELP = 'No limit: only your session and provider usage limits apply.';

const TITLE = {
  orchestrated: 'Limit for this run',
  preset: 'Limit for this run',
  autoAgent: 'Limit for this run',
} as const satisfies Record<AutoLimitKind, string>;

export const AUTO_LIMIT_COPY = {
  noLimit: NO_LIMIT,
  defaultTag: 'default',
  other: 'Other amount',
  use: 'Use this limit',
  changeDefault: 'Change default',
  invalid: 'Enter an amount more than zero.',
  fromSession: 'From the budget of this session',
  labelOf: ({ usd }: AmountParams): string =>
    usd === null ? LIMIT_NONE : `Limit: ${formatUsd(usd)}`,
  valueOf: ({ usd }: AmountParams): string => (usd === null ? 'None' : formatUsd(usd)),
  footOf: ({ usd }: AmountParams): string =>
    usd === null ? 'Default: no limit.' : `Default: ${formatUsd(usd)}.`,
  titleOf: ({ kind }: KindParams): string => TITLE[kind],
  helpOf: ({ usd }: AmountParams): string =>
    usd === null ? NO_LIMIT_HELP : 'Pauses the run at its limit. Applies to this run only.',
} as const;
