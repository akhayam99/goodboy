import type { MailItem } from '../../mailRuleTypes';
import { phrasePatternOf } from './phrasePatternOf';

type Params = { readonly mail: MailItem };

const SERVICE_ADDRESS =
  /^(?:[^@]{1,64}[+._-])?(?:no-?reply|do-?not-?reply|notifications?|mailer-daemon|postmaster|bounces?|alerts?|avvisi|billing|bollette|invoices?|fattur[ae]|fatturazione|receipts?|ricevut[ae]|orders?|shipments?|ordini|bookings?|prenotazioni|tracking|shipping|spedizioni|servizio|login|accounts?|security|status|reminders?|promemoria|newsletter|news)(?:[+.-][^@]{0,64})?@/i;
const BULK = /^(?:bulk|junk)$/i;
const AWAY = phrasePatternOf({
  phrases: ['out of office|automatic reply|risposta automatica|fuori ufficio'],
});

export const isAutomaticMail = ({ mail }: Params): boolean => {
  const { headers } = mail;
  const submitted = headers['auto-submitted'] ?? 'no';
  return (
    submitted.toLowerCase() !== 'no' ||
    headers['list-unsubscribe'] !== undefined ||
    BULK.test(headers['precedence'] ?? '') ||
    SERVICE_ADDRESS.test(mail.from.address) ||
    AWAY.test(mail.subject)
  );
};
