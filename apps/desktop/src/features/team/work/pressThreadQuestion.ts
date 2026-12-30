import type { AskRefusal } from '../../../shared/dock/openAsks';
import { STILL_ANSWERING } from '../../../shared/dock/STILL_ANSWERING';
import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import { askAboutThread } from './askAboutThread';
import type { TeamThreadText } from './teamChatTypes';
import { THREAD_NOT_READ } from './THREAD_NOT_READ';

type Params = TeamThreadText & {
  readonly asked: string;
  readonly isWholeRead: boolean;
};

export const pressThreadQuestion = ({ asked, isWholeRead, ...text }: Params): AskRefusal | null => {
  const place = { workspaceId: text.workspaceId, ...text.thread };
  const key = teamThreadKeyOf(place);
  const { teamChats, teamAsides, putTeamAside } = useAppStore.getState();
  if (asked.trim() === '') {
    return { reason: 'There is no question to ask.' };
  }
  if (!isWholeRead) {
    return { reason: THREAD_NOT_READ };
  }
  if ((teamChats[key] ?? []).some(({ status }) => status === 'running')) {
    return { reason: STILL_ANSWERING };
  }
  if (teamAsides[key]?.question === asked) {
    putTeamAside({ ...place, question: '' });
  }
  void askAboutThread({ ...text, question: asked });
  return null;
};
