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
  titleOf: ({ kind }: KindParams): string => TITLE[kind],
  help: 'Pauses the run at this limit. The smallest limit applies.',
} as const;
