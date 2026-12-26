import type { ReminderEntry } from '@goodboy/types';
import { captureWhenOf } from './captureWhenOf';
import { repeatInSentenceOf } from './repeat/repeatInSentenceOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export type CaptureSavedMessage = Readonly<{
  title: string;
  message: string;
}>;

export const captureSavedMessageOf = ({ entry, now }: Params): CaptureSavedMessage => {
  const { dueAt, repeatRule, text } = entry;
  if (dueAt === null) {
    return { title: 'Saved in Notes', message: text };
  }
  const when = captureWhenOf({ at: dueAt, now, isInSentence: true });
  const repeat = repeatRule === null ? '' : `, then ${repeatInSentenceOf({ value: repeatRule })}`;
  return { title: `Reminds you ${when}${repeat}`, message: text };
};
