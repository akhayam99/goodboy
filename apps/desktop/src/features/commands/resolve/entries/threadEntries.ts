import type { AppStore } from '../../../../store/store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailFactLineOf } from '../../../mail/work/mailFactLineOf';
import { openChannelsOf } from '../../../team/look/openChannelsOf';
import type { IndexEntry } from '../indexEntry';

type Params = { readonly state: AppStore };

const MAX_LABEL = 60;

export const threadEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const { currentWorkspaceId: workspaceId } = state;
  if (workspaceId === null) {
    return [];
  }
  const channels = new Map(
    openChannelsOf({ state, workspaceId }).map(({ channelId, name }) => [channelId, name]),
  );
  const people = new Map((state.slackUsers[workspaceId] ?? []).map(({ id, name }) => [id, name]));
  const onScreen = state.teamOnScreen[workspaceId] ?? null;
  return (state.teamFeeds[workspaceId]?.rows ?? []).flatMap((row) => {
    const { channelId, threadTs, kind, person, lastTs } = row;
    const channel = channels.get(channelId);
    if (channel === undefined || kind === 'direct') {
      return [];
    }
    const name = person.robotName ?? people.get(person.userId ?? '') ?? '';
    return [
      {
        value: teamThreadKeyOf({ workspaceId, channelId, threadTs }),
        label: `#${mailFactLineOf({ text: channel, max: MAX_LABEL })}`,
        secondary: name === '' ? [] : [mailFactLineOf({ text: name, max: MAX_LABEL })],
        detail: null,
        sessionId: null,
        projectId: null,
        activityAt: Number(lastTs) * 1000,
        isCurrent: onScreen?.channelId === channelId && onScreen.threadTs === threadTs,
      },
    ];
  });
};
