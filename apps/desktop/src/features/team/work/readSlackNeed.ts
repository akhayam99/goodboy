import { useAppStore } from '../../../store';
import { teamThreadPlaceOf } from '../../../store/slices/team/teamThreadPlaceOf';
import { lookThread } from '../../voice/tools/look/untrusted/threads/lookThread';
import { lookThreads } from '../../voice/tools/look/untrusted/threads/lookThreads';
import { lookResultOf } from './lookResultOf';
import type { LookContext, LookNeed, LookResult } from './threadLookTypes';

type SlackNeed = Extract<LookNeed, { readonly from: 'channel' | 'threads' | 'thread' }>;

type Params = {
  readonly need: SlackNeed;
  readonly channelName: string | null;
  readonly context: LookContext;
};

const THREADS_KEY = 'threads';
const LINKED = 'the linked thread';

export const readSlackNeed = async ({
  need,
  channelName,
  context: { workspaceId, channelId, handles, labels },
}: Params): Promise<LookResult> => {
  const ask = { state: useAppStore.getState(), handles, workspaceId, now: Date.now() };
  if (need.from === 'thread') {
    const place = teamThreadPlaceOf({ key: String(handles.entryOf({ handle: need.id })?.value) });
    const read = await lookThread({ ...ask, args: { thread: { handle: need.id } } });
    return lookResultOf({
      source: `the thread ${need.id} in Slack`,
      read,
      sources: [
        {
          key: `thread:${need.id}`,
          label: read.channel ?? labels.get(need.id) ?? LINKED,
          read: 'whole',
          place:
            place === null
              ? null
              : { kind: 'thread', channelId: place.channelId, threadTs: place.threadTs },
          replaces: [THREADS_KEY, `channel:${place?.channelId ?? ''}`],
        },
      ],
    });
  }
  const isHere = need.from === 'channel' && channelName !== null;
  const read = await lookThreads({
    ...ask,
    args: { query: need.words, ...(isHere && { channel: channelName }) },
  });
  read.threads?.forEach(({ thread, channel }) => labels.set(thread, channel));
  const isWhole = read.notRead === undefined && read.notConfirmed === undefined;
  return lookResultOf({
    source: isHere ? 'more of this channel in Slack' : 'other threads in Slack',
    read,
    sources: [
      {
        key: isHere ? `channel:${channelId}` : THREADS_KEY,
        label: isHere ? `#${channelName}` : 'other threads',
        read: isWhole ? 'whole' : 'part',
        place: null,
        replaces: [],
      },
    ],
  });
};
