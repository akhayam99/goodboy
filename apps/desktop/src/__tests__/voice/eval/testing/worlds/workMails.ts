import { mailMessageOf } from '../../../../../features/mail/view/testing/mailMessageOf';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';

const ROW_HASH = 'mail-dana';

export const workMails: WorldBuilder = ({ fx, commandId }) => {
  if (!commandId.startsWith('mail.')) {
    return null;
  }
  const mail = mailMessageOf({
    from: 'dana@northwind.example',
    name: 'Dana Reed',
    subject: 'Rollout on Friday',
    text: 'Can you confirm the rollout for Friday?',
  });
  return workCaseWorld({
    state: {
      mailLooks: {
        [fx.workspace.id]: {
          reads: {},
          rows: [
            {
              place: 'you',
              imitation: null,
              row: {
                key: 'thread:dana',
                hash: ROW_HASH,
                kind: 'person',
                turn: 'yours',
                work: 'reply',
                reason: 'alone',
                sessionId: null,
                isFirstContact: false,
                lockedIds: [],
                closedIds: [],
                oldHashes: [],
                mails: [mail],
                sender: mail.from,
                lastMailAt: mail.at,
                isUnread: true,
              },
            },
          ],
        },
      },
    },
  });
};
