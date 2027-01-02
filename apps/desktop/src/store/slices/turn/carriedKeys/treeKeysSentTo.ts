import type { ProviderId, TurnEvent } from '@goodboy/types';
import { keysIn } from '../../../../shared/utils/carriedKeys/keysIn';
import { companyOf } from './companyOf';
import { companyTextsOf } from './companyTextsOf';
import { handedTextsOf, type HandedBy } from './handedTextsOf';
import { keyIdOf } from './keyIdOf';
import { keysSentTo } from './keysSentTo';

type Params = {
  readonly lead: ReadonlyArray<TurnEvent>;
  readonly children: ReadonlyArray<ReadonlyArray<TurnEvent>>;
  readonly delegations: ReadonlyArray<HandedBy>;
  readonly provider: ProviderId;
  readonly model: string;
};

export const treeKeysSentTo = ({
  lead,
  children,
  delegations,
  provider,
  model,
}: Params): ReadonlySet<string> => {
  const company = companyOf({ provider, model });
  const leadTexts = companyTextsOf({ events: lead });
  const texts = [...leadTexts, ...children.flatMap((events) => companyTextsOf({ events }))];
  const exact = texts.filter((text) => text.source !== 'app');
  const given = [
    ...exact.filter((text) => text.company === company).map(({ text }) => text),
    ...handedTextsOf({ delegations, texts, company }),
  ];
  const elsewhere = exact
    .filter((text) => text.company !== company)
    .map(({ text }) => keyIdOf({ text }));
  const isLeadHere = leadTexts.every((text) => text.company === company);
  const whole = [lead, ...(isLeadHere ? children : [])].flatMap((events) => [
    ...keysSentTo({ events, provider, model }),
  ]);
  return new Set([
    ...given.flatMap((text) => keysIn({ text })),
    ...whole.filter((key) => !elsewhere.some((text) => text.includes(keyIdOf({ text: key })))),
  ]);
};
