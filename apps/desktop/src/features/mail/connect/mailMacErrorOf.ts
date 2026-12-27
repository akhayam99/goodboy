import type { MacMailOutcome } from '../../../store/slices/mail/types';
import { MAIL_MAC_COPY } from './mailMacCopy';

type Failed = Extract<MacMailOutcome, { readonly kind: 'failed' }>;

type Params = { readonly outcome: Failed };

const UNANSWERED = "Mail didn't answer. Open Mail on this Mac and retry.";

const SENTENCES: Readonly<Partial<Record<Failed['reason'], string>>> = {
  mac_mail: UNANSWERED,
  timeout: UNANSWERED,
  mac_unchecked: MAIL_MAC_COPY.unchecked,
};

export const mailMacErrorOf = ({ outcome }: Params): string =>
  SENTENCES[outcome.reason] ?? outcome.message;
