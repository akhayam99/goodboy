import { askKeyOf } from '../../../../shared/dock/askKeyOf';
import { useOpenAsk } from '../../../../shared/hooks/useOpenAsk';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { NO_THREAD_READER } from '../../work/NO_THREAD_READER';
import type { TeamThreadText } from '../../work/teamChatTypes';
import { THREAD_NOT_READ } from '../../work/THREAD_NOT_READ';
import type { TeamAsideDoor } from '../useTeamAside';
import type { TeamColumn } from '../useTeamColumn';

type Params = TeamThreadText & {
  readonly isWholeRead: boolean;
  readonly canAsk: boolean;
  readonly aside: Pick<TeamAsideDoor, 'open'>;
  readonly column: Pick<TeamColumn, 'sheet' | 'open'>;
};

const FORM_OPEN = 'A task or a session is open beside this thread. Close it, then ask.';

export const useThreadOpenAsk = ({ isWholeRead, canAsk, aside, column, ...text }: Params): void => {
  const { workspaceId, thread } = text;
  useOpenAsk({
    key: askKeyOf({ kind: 'thread', key: teamThreadKeyOf({ workspaceId, ...thread }) }),
    press: async ({ question }) => {
      if (mailReaderOf({ workspaceId }) === null) {
        return { reason: `${NO_THREAD_READER}.` };
      }
      if (column.sheet !== null) {
        return { reason: FORM_OPEN };
      }
      if (question !== null) {
        const { pressThreadQuestion } = await import('../../work/pressThreadQuestion');
        const refusal = pressThreadQuestion({ ...text, asked: question, isWholeRead });
        if (refusal === null) {
          aside.open();
        }
        return refusal;
      }
      if (!canAsk) {
        return { reason: THREAD_NOT_READ };
      }
      column.open();
      return null;
    },
  });
};
