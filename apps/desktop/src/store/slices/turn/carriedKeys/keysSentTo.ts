import type { ProviderId, TurnEvent } from '@goodboy/types';
import { keysIn } from '../../../../shared/utils/carriedKeys/keysIn';
import { companyOf } from './companyOf';
import { companyTextsOf } from './companyTextsOf';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly provider: ProviderId;
  readonly model: string;
  readonly isPartial?: boolean;
};

export const keysSentTo = ({
  events,
  provider,
  model,
  isPartial = false,
}: Params): ReadonlySet<string> => {
  const target = companyOf({ provider, model });
  const sent: string[] = [];
  let hasMoved = isPartial;
  for (const { company, source, text } of companyTextsOf({ events })) {
    hasMoved ||= company !== target;
    if (company === target && (source !== 'app' || !hasMoved)) {
      sent.push(text);
    }
  }
  return new Set(sent.flatMap((text) => keysIn({ text })));
};
