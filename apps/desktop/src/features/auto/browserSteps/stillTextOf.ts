import type { BrowserStep } from '@goodboy/types';
import { formatInteger } from '../../../shared/utils/formatInteger';

type Params = {
  readonly step: Pick<BrowserStep, 'startedAt' | 'at'>;
};

const MINUTE_MS = 60_000;

export const stillTextOf = ({ step }: Params): string => {
  const minutes = Math.max(1, Math.floor((step.at - step.startedAt) / MINUTE_MS));
  return `Nothing new on the page for ${formatInteger(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`;
};
