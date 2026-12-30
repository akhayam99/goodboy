import { toCommandError } from '../../../../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../../../../store';
import { teamThreadPlaceOf } from '../../../../../../store/slices/team/teamThreadPlaceOf';
import { mailFactLineOf } from '../../../../../mail/work/mailFactLineOf';
import { isSamePerson } from '../../../../../team/look/isSamePerson';
import { loadOpenWords } from '../../../../../team/look/loadOpenWords';
import { noThreadsReasonOf } from '../../../../../team/look/noThreadsReasonOf';
import { OPEN_THREAD_LINES } from '../../../../../team/look/OPEN_THREAD_LINES';
import { openChannelsOf } from '../../../../../team/look/openChannelsOf';
import { openThreadTextOf } from '../../../../../team/look/openThreadTextOf';
import { openThreadViewOf } from '../../../../../team/look/openThreadViewOf';
import { withPublicNames } from '../../../../../team/look/withPublicNames';
import { teamReader } from '../../../../../team/teamReader';
import { handleValueOf } from '../../../handleValueOf';
import { notAvailableOf } from '../notAvailableOf';
import type { PrivateLookParams } from '../privateLookTypes';
import { UNTRUSTED_CAPS } from '../untrustedCaps';
import type { UntrustedRead } from '../untrustedRead';
import { THREAD_ARG_KIND } from './threadArgKind';

export type ThreadRead = UntrustedRead & { readonly channel?: string };

const { source, noHandle, elsewhere, closed, changed, deleted, noAnswer } = OPEN_THREAD_LINES;
const GONE = 'not_found';

export const lookThread = async ({
  args,
  state,
  handles,
  workspaceId,
  now,
}: PrivateLookParams): Promise<ThreadRead> => {
  const value = handleValueOf({ args, name: 'thread', handles, kind: THREAD_ARG_KIND });
  const place = typeof value === 'string' ? teamThreadPlaceOf({ key: value }) : null;
  if (place === null) {
    return notAvailableOf({ source, reason: noHandle });
  }
  const { channelId, threadTs } = place;
  const reason =
    place.workspaceId === workspaceId ? noThreadsReasonOf({ state, workspaceId }) : elsewhere;
  if (reason !== null) {
    return notAvailableOf({ source, reason });
  }
  if (!openChannelsOf({ state, workspaceId }).some((open) => open.channelId === channelId)) {
    return notAvailableOf({ source, reason: closed });
  }
  const words = await loadOpenWords({ workspaceId });
  const answer = await teamReader
    .publicThread({ workspaceId, channelId, threadTs })
    .catch((error: unknown) => toCommandError(error).kind);
  if (typeof answer === 'string') {
    return notAvailableOf({ source, reason: answer === GONE ? deleted : noAnswer });
  }
  const after = useAppStore.getState();
  const feed = after.teamFeeds[workspaceId];
  if (answer === null || feed === undefined || !isSamePerson({ one: feed.person, other: answer })) {
    return notAvailableOf({ source, reason: changed });
  }
  const channel = openChannelsOf({ state: after, workspaceId }).find(
    (open) => open.channelId === channelId,
  );
  if (channel === undefined || answer.messages === null) {
    return notAvailableOf({ source, reason: closed });
  }
  const view = openThreadViewOf({ feed, channel, threadTs, messages: answer.messages });
  if (view === null) {
    return notAvailableOf({ source, reason: deleted });
  }
  const { text, isCut } = openThreadTextOf({
    messages: view.messages,
    words: withPublicNames({ words, channels: feed.channels, publicIds: [channelId] }),
    now,
    max: UNTRUSTED_CAPS.threadChars,
  });
  return {
    text,
    source,
    isTruncated: isCut,
    concluded: 'Read one Slack thread',
    channel: `#${mailFactLineOf({ text: channel.name, max: UNTRUSTED_CAPS.threadNameChars })}`,
  };
};
