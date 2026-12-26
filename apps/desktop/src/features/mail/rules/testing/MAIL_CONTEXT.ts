import type { MailContext } from '../mailRuleTypes';

export const MAIL_CONTEXT: MailContext = {
  myAddresses: ['me@harborline.example', 'robin.hale@cloud.example'],
  myNames: ['Robin'],
  knownPeople: ['nora@northwind.example', 'dana@cascadia.example', 'sam@acme.example'],
  projects: [
    'github:harborline/ledger-core',
    'github:harborline/payments-api',
    'gitlab:harborline/notify-relay',
  ],
  openWork: [{ sessionId: 's1', items: ['github:harborline/payments-api#412', 'HBL-412'] }],
};
