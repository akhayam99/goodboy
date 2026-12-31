import type { AskRefusal } from '../../../shared/dock/openAsks';
import type { TeamThreadText } from '../work/teamChatTypes';
import { lookIntoThread } from './lookIntoThread';
import { lookRefusalOf } from './lookRefusalOf';

type Params = TeamThreadText & {
  readonly isWholeRead: boolean;
};

export const pressThreadLook = ({ isWholeRead, ...text }: Params): AskRefusal | null => {
  const { workspaceId, thread } = text;
  const refusal = lookRefusalOf({ workspaceId, thread, isWholeRead });
  if (refusal === null) {
    void lookIntoThread(text);
  }
  return refusal;
};
