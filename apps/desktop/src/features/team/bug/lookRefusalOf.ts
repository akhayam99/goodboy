import type { AskRefusal } from '../../../shared/dock/openAsks';
import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import { mailCheckProjectsOf } from '../../mail/work/mailCheckProjectsOf';
import { mailReaderOf } from '../../mail/work/mailReaderOf';
import type { TeamThreadText } from '../work/teamChatTypes';
import { isThreadBusy } from './isThreadBusy';
import { LOOK_REFUSALS } from './LOOK_REFUSALS';

type Params = Pick<TeamThreadText, 'workspaceId' | 'thread'> & {
  readonly isWholeRead: boolean;
};

export const lookRefusalOf = ({ workspaceId, thread, isWholeRead }: Params): AskRefusal | null => {
  if (mailReaderOf({ workspaceId }) === null) {
    return { reason: LOOK_REFUSALS.reader };
  }
  if (mailCheckProjectsOf({ workspaceId }).length === 0) {
    return { reason: LOOK_REFUSALS.code };
  }
  if (!isWholeRead) {
    return { reason: LOOK_REFUSALS.notRead };
  }
  const turns = useAppStore.getState().teamChats[teamThreadKeyOf({ workspaceId, ...thread })] ?? [];
  if (isThreadBusy({ turns })) {
    return { reason: LOOK_REFUSALS.busy };
  }
  return null;
};
