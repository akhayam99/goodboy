import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import { newThreadTurn } from '../work/newThreadTurn';
import type { TeamThreadText } from '../work/teamChatTypes';
import { bugAccountOf } from './bugAccountOf';
import { changeLookTurn } from './changeLookTurn';
import { failLook } from './failLook';
import { LOOK_VERB } from './LOOK_VERB';
import { offerLook } from './offerLook';
import { readTaskOf } from './readTaskOf';
import { startLookWhenHeld } from './startLookWhenHeld';

type Params = TeamThreadText;

export const lookIntoThread = async ({ ...text }: Params): Promise<void> => {
  const { workspaceId, thread } = text;
  const chat = { workspaceId, ...thread };
  const key = teamThreadKeyOf(chat);
  const turnId = crypto.randomUUID();
  const startedAt = Date.now();
  const isBegun = useAppStore.getState().beginTeamTurn({
    ...chat,
    turn: {
      ...newThreadTurn({ id: turnId, question: LOOK_VERB }),
      look: {
        stage: 'telling',
        startedAt,
        tookMs: 0,
        runId: null,
        hold: 'not-asked',
        account: null,
        finding: null,
        readTask: null,
        task: null,
        sessionId: null,
      },
    },
  });
  if (!isBegun) {
    return;
  }
  const place = { ...chat, turnId };
  const isGone = (): boolean =>
    !(useAppStore.getState().teamChats[key] ?? []).some(({ id }) => id === turnId);
  try {
    const told = await bugAccountOf({
      ...text,
      isGone,
      onProgress: ({ change }) => changeLookTurn({ ...place, change }),
    });
    if (isGone()) {
      return;
    }
    if (!told.isOk) {
      changeLookTurn({ ...place, change: told.kept });
      failLook({ ...place, error: told.message });
      return;
    }
    const { account, isClosed, kept } = told;
    const readTask = readTaskOf({ workspaceId, messages: text.messages, sources: kept.sources });
    changeLookTurn({ ...place, change: { ...kept, runId: null }, look: { account, readTask } });
    if (isClosed) {
      offerLook({ ...place, hold: 'not-asked', tookMs: Date.now() - startedAt });
      return;
    }
    await startLookWhenHeld(place);
  } catch (error) {
    failLook({ ...place, error });
  }
};
