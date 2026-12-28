import type { AppStore } from '../../../../store/store';
import { mailFactLineOf } from '../../../mail/work/mailFactLineOf';
import { mailOpenedOf } from '../../../mail/view/mailOpenedOf';
import { readableMailsOf } from '../../../mail/view/readableMailsOf';
import type { IndexEntry } from '../indexEntry';

type Params = { readonly state: AppStore };

const MAX_LABEL = 60;

export const mailEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const { currentWorkspaceId: workspaceId, mailSealed: sealed } = state;
  const look = workspaceId === null ? undefined : state.mailLooks[workspaceId];
  if (workspaceId === null || look === undefined) {
    return [];
  }
  return look.rows
    .filter(
      ({ row, imitation }) =>
        imitation === null && readableMailsOf({ mails: row.mails, sealed }).length > 0,
    )
    .map(({ row }) => {
      const name = mailFactLineOf({ text: row.sender.name, max: MAX_LABEL });
      const subject = mailOpenedOf({ row })?.subject ?? '';
      return {
        value: row.hash,
        label: name === '' ? row.sender.address : name,
        secondary: [mailFactLineOf({ text: subject, max: MAX_LABEL })],
        detail: null,
        sessionId: null,
        projectId: null,
        activityAt: row.lastMailAt,
        isCurrent: state.mailOnScreen[workspaceId] === row.hash,
      };
    });
};
