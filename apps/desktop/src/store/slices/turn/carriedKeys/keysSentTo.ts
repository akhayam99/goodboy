import type { ProviderId, TurnEvent } from '@goodboy/types';
import { keysIn } from '../../../../shared/utils/carriedKeys/keysIn';
import { companyOf } from './companyOf';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly provider: ProviderId;
  readonly model: string;
};

type UserTurn = Extract<TurnEvent, { kind: 'user_text' }>;

type TurnParams = {
  readonly event: UserTurn;
  readonly typed: ReadonlyMap<string, string>;
  readonly hasMoved: boolean;
};

type MoveParams = {
  readonly next: string;
};

const textsSentIn = ({ event, typed, hasMoved }: TurnParams): ReadonlyArray<string> =>
  event.deliveredBy !== 'auto' || !hasMoved
    ? [event.text]
    : (event.outboxIds ?? []).flatMap((id) => typed.get(id) ?? []);

export const keysSentTo = ({ events, provider, model }: Params): ReadonlySet<string> => {
  const target = companyOf({ provider, model });
  const typed = new Map(
    events.flatMap((event) =>
      event.kind === 'operator_text' && event.outboxId !== undefined
        ? [[event.outboxId, event.text] as const]
        : [],
    ),
  );
  const sent: string[] = [];
  let company = target;
  let hasMoved = false;
  let said = '';
  const closeReply = (): void => {
    if (company === target) {
      sent.push(said);
    }
    said = '';
  };
  const moveTo = ({ next }: MoveParams): void => {
    closeReply();
    company = next;
    hasMoved ||= next !== target;
  };
  for (const event of events) {
    if (event.kind === 'user_text') {
      moveTo({
        next:
          event.provider === undefined
            ? ''
            : companyOf({ provider: event.provider, model: event.model ?? null }),
      });
      if (company === target) {
        sent.push(...textsSentIn({ event, typed, hasMoved }));
      }
      continue;
    }
    if (
      event.kind === 'provider_session_init' &&
      event.provider !== undefined &&
      !company.startsWith(event.provider)
    ) {
      moveTo({ next: companyOf({ provider: event.provider, model: null }) });
      continue;
    }
    if (event.kind === 'assistant_text') {
      said += event.delta;
    }
  }
  closeReply();
  return new Set(sent.flatMap((text) => keysIn({ text })));
};
