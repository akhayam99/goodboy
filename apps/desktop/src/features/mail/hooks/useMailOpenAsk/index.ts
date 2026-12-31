import type { WorkspaceId } from '@goodboy/types';
import { askKeyOf } from '../../../../shared/dock/askKeyOf';
import type { DockAskState } from '../../../../shared/dock/dockTypes';
import { STILL_ANSWERING } from '../../../../shared/dock/STILL_ANSWERING';
import { useOpenAsk } from '../../../../shared/hooks/useOpenAsk';
import { focusMailAsk } from '../../view/focusMailAsk';
import type { MailEntry } from '../../view/mailEntryTypes';
import { mailChatKeyOf } from '../../work/mailChatKeyOf';
import { mailReaderOf } from '../../work/mailReaderOf';
import { NO_MAIL_READER } from '../../work/NO_MAIL_READER';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly entry: MailEntry;
  readonly dock: Pick<DockAskState, 'isAnswering' | 'ask'>;
  readonly isFieldShown: boolean;
};

const FORM_OPEN = 'Something else is open under this mail. Close it, then ask.';

export const useMailOpenAsk = ({ workspaceId, entry, dock, isFieldShown }: Params): void => {
  const { hash, imitation, isLocked, row } = entry;
  useOpenAsk({
    key: askKeyOf({ kind: 'mail', key: mailChatKeyOf({ workspaceId, rowHash: hash }) }),
    press: async ({ question }) => {
      if (imitation !== null) {
        return { reason: `This mail only pretends to be from ${imitation.of}.` };
      }
      if (row.kind === 'private' || isLocked) {
        return { reason: 'This mail may hold a code, so no agent reads it.' };
      }
      if (mailReaderOf({ workspaceId }) === null) {
        return { reason: NO_MAIL_READER };
      }
      if (!isFieldShown) {
        return { reason: FORM_OPEN };
      }
      if (question === null) {
        focusMailAsk();
        return null;
      }
      if (dock.isAnswering) {
        return { reason: STILL_ANSWERING };
      }
      void dock.ask({ asked: question });
      return null;
    },
  });
};
