import type { TurnEvent } from '@goodboy/types';
import { companyOf } from './companyOf';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

export type CompanyText = {
  readonly company: string;
  readonly runId: string;
  readonly source: 'typed' | 'app' | 'said';
  readonly text: string;
  readonly deliveryId?: string;
};

type MoveParams = {
  readonly next: string;
};

export const companyTextsOf = ({ events }: Params): ReadonlyArray<CompanyText> => {
  const typed = new Map(
    events.flatMap((event) =>
      event.kind === 'operator_text' && event.outboxId !== undefined
        ? [[event.outboxId, event.text] as const]
        : [],
    ),
  );
  const texts: CompanyText[] = [];
  let company = '';
  let said = '';
  let saidRunId = '';
  const moveTo = ({ next }: MoveParams): void => {
    if (said !== '') {
      texts.push({ company, runId: saidRunId, source: 'said', text: said });
    }
    said = '';
    company = next;
  };
  for (const event of events) {
    if (event.kind === 'user_text') {
      const { runId, text, provider, model = null, deliveryId } = event;
      moveTo({ next: provider === undefined ? '' : companyOf({ provider, model }) });
      if (event.deliveredBy !== 'auto') {
        texts.push({ company, runId, source: 'typed', text });
        continue;
      }
      texts.push({
        company,
        runId,
        source: 'app',
        text,
        ...(deliveryId !== undefined && { deliveryId }),
      });
      for (const id of event.outboxIds ?? []) {
        texts.push({ company, runId, source: 'typed', text: typed.get(id) ?? '' });
      }
      continue;
    }
    if (
      event.kind === 'provider_session_init' &&
      event.provider !== undefined &&
      !company.startsWith(event.provider)
    ) {
      moveTo({ next: companyOf({ provider: event.provider, model: null }) });
      texts.push({ company, runId: event.runId, source: 'app', text: '' });
      continue;
    }
    if (event.kind === 'assistant_text') {
      said += event.delta;
      saidRunId = event.runId;
    }
  }
  moveTo({ next: company });
  return texts;
};
