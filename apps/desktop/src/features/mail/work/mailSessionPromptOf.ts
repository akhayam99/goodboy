import type { MailMessage } from '@goodboy/types';
import { mailQuoteOf } from './mailQuoteOf';

type Params = {
  readonly goal: string;
  readonly message: MailMessage;
  readonly isQuoted: boolean;
};

export const mailSessionPromptOf = ({ goal, message, isQuoted }: Params): string =>
  isQuoted ? `${goal}\n\n${mailQuoteOf({ message })}` : goal;
