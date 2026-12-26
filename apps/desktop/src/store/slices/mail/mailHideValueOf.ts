import type { MailHideParams } from './types';

export const mailHideValueOf = ({ kind, value }: MailHideParams): string =>
  kind === 'sender' ? value.trim().toLowerCase() : value;
