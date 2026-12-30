import { withinLimit } from '../../commands/answers/withinLimit';
import { meetingReadersOf } from './meetingReadersOf';
import { missedSourceOf } from './missedSourceOf';
import { readMeetingNeed } from './readMeetingNeed';
import { readSlackNeed } from './readSlackNeed';
import { readTaskNeed } from './readTaskNeed';
import { THREAD_LOOK_LIMITS } from './THREAD_LOOK_LIMITS';
import type { LookContext, LookNeed, LookOffer, LookResult } from './threadLookTypes';

type OpenNeed = Exclude<LookNeed, { readonly from: 'code' }>;

type Params = {
  readonly need: OpenNeed;
  readonly offer: LookOffer;
  readonly context: LookContext;
};

const WHERE: Readonly<Record<OpenNeed['from'], string>> = {
  channel: 'more of this channel in Slack',
  threads: 'other threads in Slack',
  thread: 'a thread in Slack',
  tasks: 'the task trackers',
  task: 'a task or an error of a tracker',
  meetings: 'the meetings of the person',
  report: 'a meeting of the person',
  said: 'a meeting of the person',
};
const NO_CONSENT = "The person doesn't let their meetings be read.";

const openNeedOf = async ({ need, offer, context }: Params): Promise<LookResult> => {
  switch (need.from) {
    case 'channel':
    case 'threads':
    case 'thread':
      return readSlackNeed({ need, channelName: offer.channelName, context });
    case 'tasks':
    case 'task':
      return readTaskNeed({ need, context });
    case 'meetings':
    case 'report':
    case 'said': {
      if ((await meetingReadersOf({ workspaceId: context.workspaceId })).length === 0) {
        throw new Error(NO_CONSENT);
      }
      return readMeetingNeed({ need, context });
    }
    default: {
      const exhaustive: never = need;
      return exhaustive;
    }
  }
};

export const readThreadNeed = async ({ need, offer, context }: Params): Promise<LookResult> => {
  const missed: LookResult = {
    source: WHERE[need.from],
    text: '',
    note: null,
    sources: [missedSourceOf({ need, offer, context })],
    isMeeting: false,
  };
  const inTime: Array<LookResult> = [];
  try {
    await withinLimit({
      read: openNeedOf({ need, offer, context }).then((result) => inTime.push(result)),
      limitMs: THREAD_LOOK_LIMITS.readMs,
    });
    return inTime[0] ?? missed;
  } catch {
    return missed;
  }
};
