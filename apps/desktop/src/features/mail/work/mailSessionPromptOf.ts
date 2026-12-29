import type { MailMessage } from '@goodboy/types';
import { mailThreadQuoteOf } from './mailThreadQuoteOf';

type Params = {
  readonly goal: string;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly isQuoted: boolean;
};

export const mailSessionPromptOf = ({ goal, mails, isQuoted }: Params): string =>
  isQuoted ? `${goal}\n\n${mailThreadQuoteOf({ mails })}` : goal;
