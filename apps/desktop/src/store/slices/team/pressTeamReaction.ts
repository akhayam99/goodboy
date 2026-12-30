import { endTeamLater } from '@goodboy/db';
import { slackAddReaction, slackRemoveReaction } from '../../../features/integrations/slack/client';
import { slackRefusalOf } from '../../../features/integrations/slack/slackRefusalOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { toCommandError } from '../../../shared/lib/invokeCommand';
import type { SliceDeps } from '../../slice-types';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import { announceTeamChanged } from './announceTeamChanged';
import { changeTeamFeed } from './changeTeamFeed';
import { holdTeamReaction } from './holdTeamReaction';
import { readTeamKept } from './readTeamKept';
import { teamReactionKeyOf } from './teamReactionKeyOf';
import { teamWrites } from './teamWrites';
import type { PressTeamReactionParams } from './types';
import { withTeamReaction } from './withTeamReaction';

type LaterParams = SliceDeps &
  Pick<PressTeamReactionParams, 'workspaceId' | 'channelId' | 'threadTs'>;

type OnScreenParams = Omit<LaterParams, 'set'>;

const SEEING = 'eyes';
const ALREADY_SO: ReadonlyArray<string> = ['already_reacted', 'no_reaction'];

const sendPress = async ({
  workspaceId,
  channelId,
  messageTs,
  name,
  isOn,
}: PressTeamReactionParams): Promise<void> => {
  const send = isOn ? slackAddReaction : slackRemoveReaction;
  try {
    await send({ workspaceId, channelId, messageTs, name });
  } catch (error: unknown) {
    const { message } = toCommandError(error);
    if (!ALREADY_SO.some((word) => message.includes(word))) {
      throw error;
    }
  }
};

const isOnScreen = ({ get, workspaceId, channelId, threadTs }: OnScreenParams): boolean => {
  const shown = get().teamOnScreen[workspaceId] ?? null;
  return shown !== null && shown.channelId === channelId && shown.threadTs === threadTs;
};

const endDueLater = ({ set, get, workspaceId, channelId, threadTs }: LaterParams): Promise<void> =>
  teamWrites.queue.run({
    key: workspaceId,
    task: async () => {
      const feed = get().teamFeeds[workspaceId];
      const isBack = feed?.rows.some(
        (row) => row.channelId === channelId && row.threadTs === threadTs && row.why === 'back',
      );
      const later = feed?.marks.find(
        (mark) =>
          mark.kind === 'later' && mark.channelId === channelId && mark.threadTs === threadTs,
      );
      if (feed === undefined || isBack !== true || later === undefined) {
        return;
      }
      const { person } = feed;
      const { updatedAt } = later;
      await endTeamLater({ db: tauriDatabase, person, channelId, threadTs, updatedAt });
      const kept = await readTeamKept({ person });
      changeTeamFeed({ set, workspaceId, kept, now: Date.now() });
      announceTeamChanged();
    },
  });

export const pressTeamReaction = ({ set, get }: SliceDeps) => {
  return async (press: PressTeamReactionParams): Promise<boolean> => {
    const { workspaceId, channelId, threadTs, messageTs, name, isOn, onRefusal } = press;
    const key = teamReactionKeyOf({ workspaceId, channelId, threadTs, messageTs, name });
    const claim = teamWrites.presses.claim({ key });
    holdTeamReaction({ set, key, isOn });
    onRefusal?.({ refusal: null });
    return teamWrites.queue.run({
      key,
      task: async () => {
        if (!claim.isCurrent()) {
          return false;
        }
        try {
          await sendPress(press);
        } catch (error: unknown) {
          if (claim.isCurrent()) {
            holdTeamReaction({ set, key, isOn: null });
            const refusal = slackRefusalOf({ error, act: 'react' });
            const isThere = isOnScreen({ get, workspaceId, channelId, threadTs });
            if (onRefusal !== undefined && refusal.fix !== null && isThere) {
              onRefusal({ refusal });
              return false;
            }
            await get().reportError({
              title: isOn ? "Couldn't add the reaction" : "Couldn't remove the reaction",
              error: new Error(refusal.text),
              recovery: NOTHING_CHANGED,
              workspaceId,
            });
          }
          return false;
        }
        changeTeamFeed({
          set,
          workspaceId,
          now: Date.now(),
          channels: ({ channels, person: { userId } }) =>
            withTeamReaction({ channels, channelId, messageTs, name, isOn, userId }),
        });
        if (claim.isCurrent()) {
          holdTeamReaction({ set, key, isOn: null });
        }
        if (isOn && name !== SEEING) {
          await endDueLater({ set, get, workspaceId, channelId, threadTs }).catch(
            (error: unknown) => console.warn('ending a Later in Slack failed', error),
          );
        }
        return true;
      },
    });
  };
};
