import type { IntegrationKeyStatus } from '../../store/slices/integrations/state';
import { connectEndDateOf } from './connectEndDateOf';
import { daysUntilEndOf } from './daysUntilEndOf';
import { computerWord } from '../../shared/platform/computerWord';

type Params = {
  readonly label: string;
  readonly noun: 'token' | 'key';
  readonly status: IntegrationKeyStatus | null;
  readonly endsAt: string | null;
  readonly nowMs: number;
};

export const endedTitleOf = ({ label, noun, status, endsAt, nowMs }: Params): string | null => {
  if (status === 'missing') {
    return `Your ${label} ${noun} isn't on this ${computerWord()}`;
  }
  if (status !== 'refused') {
    return null;
  }
  if (endsAt === null || daysUntilEndOf({ endsAt, nowMs }) > 0) {
    return `${label} no longer takes your ${noun}`;
  }
  const date = connectEndDateOf({ endsAt });
  return daysUntilEndOf({ endsAt, nowMs }) === -1
    ? `Your ${label} ${noun} ended yesterday, ${date}`
    : `Your ${label} ${noun} ended on ${date}`;
};
