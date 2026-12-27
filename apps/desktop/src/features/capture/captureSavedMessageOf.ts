import type { ReminderEntry } from '@goodboy/types';
import { captureWhenOf } from './captureWhenOf';
import { repeatInSentenceOf } from './repeat/repeatInSentenceOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly isCutShort?: boolean;
};

export type CaptureSavedMessage = Readonly<{
  title: string;
  message: string;
}>;

const CUT_SHORT = 'Saved without the last words';

export const captureSavedMessageOf = ({
  entry,
  now,
  isCutShort = false,
}: Params): CaptureSavedMessage => {
  const { dueAt, repeatRule, text } = entry;
  if (dueAt === null && isCutShort) {
    return { title: CUT_SHORT, message: text };
  }
  if (dueAt === null) {
    return { title: 'Saved in Notes', message: text };
  }
  const when = captureWhenOf({ at: dueAt, now, isInSentence: true });
  const repeat = repeatRule === null ? '' : `, then ${repeatInSentenceOf({ value: repeatRule })}`;
  const reminds = `Reminds you ${when}${repeat}`;
  return isCutShort
    ? { title: CUT_SHORT, message: `${reminds}. ${text}` }
    : { title: reminds, message: text };
};
