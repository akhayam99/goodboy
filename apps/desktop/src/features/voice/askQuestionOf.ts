import type { PendingConfirm } from '../commands/plan';
import { joinedActsOf } from './joinedActsOf';

type Params = {
  readonly pending: Pick<PendingConfirm, 'text' | 'covers'>;
};

export const askQuestionOf = ({ pending }: Params): string => {
  const texts = [pending.text, ...(pending.covers ?? []).map((covered) => covered.text)];
  const asked = joinedActsOf({ texts }).trim();
  return /[.?!]$/.test(asked) ? asked : `${asked}?`;
};
