import { MailScene } from './MailScene';

export const MAIL_PLACE_SCENES = {
  'mail-home': () => <MailScene variant="home" />,
  'mail-open': () => <MailScene variant="open" />,
  'mail-draft': () => <MailScene variant="draft" />,
  'mail-finding': () => <MailScene variant="finding" />,
  'mail-session': () => <MailScene variant="session" />,
  'mail-check': () => <MailScene variant="check" />,
  'mail-imitation': () => <MailScene variant="imitation" />,
  'mail-unsigned': () => <MailScene variant="unsigned" />,
  'mail-pile': () => <MailScene variant="pile" />,
  'mail-folded': () => <MailScene variant="folded" />,
  'mail-empty': () => <MailScene variant="empty" />,
  'mail-connect': () => <MailScene variant="connect" />,
  'mail-connect-none': () => <MailScene variant="connect-none" />,
  'mail-connect-denied': () => <MailScene variant="connect-denied" />,
  'mail-connect-exposed': () => <MailScene variant="connect-exposed" />,
  'mail-accounts-one': () => <MailScene variant="accounts-one" />,
  'mail-accounts-three': () => <MailScene variant="accounts-three" />,
  'mail-accounts-seven': () => <MailScene variant="accounts-seven" />,
  'mail-waking': () => <MailScene variant="waking" />,
  'mail-failed': () => <MailScene variant="failed" />,
};
