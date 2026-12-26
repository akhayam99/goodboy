import type { MailMessage } from '@goodboy/types';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailDayLabelOf } from './mailDayLabelOf';
import { mailDayOf } from './mailDayOf';
import type { MailFact } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';

type Params = {
  readonly message: MailMessage;
  readonly now: number;
};

type WordsParams = { readonly words: string };

const STAGE_LABELS: ReadonlyArray<string> = ['Ordered', 'Shipped', 'Out for delivery', 'Delivered'];

const parcelStepOf = ({ words }: WordsParams): number | null => {
  if (!MAIL_FACT_WORDS.willArrive.test(words) && MAIL_FACT_WORDS.delivered.test(words)) {
    return 4;
  }
  if (MAIL_FACT_WORDS.onItsWay.test(words)) {
    return 3;
  }
  if (MAIL_FACT_WORDS.shipped.test(words)) {
    return 2;
  }
  return MAIL_FACT_WORDS.ordered.test(words) ? 1 : null;
};

export const parcelFactOf = ({ message, now }: Params): MailFact | null => {
  const words = mailWordingOf({ message });
  const step = parcelStepOf({ words });
  const said = MAIL_FACT_WORDS.arrivalDay.exec(words)?.[1];
  const day = said === undefined ? null : mailDayOf({ word: said, from: message.at });
  const window = MAIL_FACT_WORDS.window.exec(words);
  const small = window === null ? message.subject : `${window[1] ?? ''} to ${window[2] ?? ''}`;
  if (day !== null && step !== 4) {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const verb = day < today.getTime() ? 'Expected' : 'Arrives';
    return { big: `${verb} ${mailDayLabelOf({ day, now, weekday: 'long' })}`, small, step };
  }
  if (step === null) {
    return null;
  }
  return { big: STAGE_LABELS[step - 1] ?? '', small, step };
};
