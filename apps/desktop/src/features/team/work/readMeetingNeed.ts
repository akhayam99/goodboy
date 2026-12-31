import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { lookMeetings } from '../../voice/tools/look/untrusted/meetings/lookMeetings';
import { lookReport, type ReportRead } from '../../voice/tools/look/untrusted/meetings/lookReport';
import { lookSaid } from '../../voice/tools/look/untrusted/meetings/lookSaid';
import { MEETING_READ_LINES } from '../../voice/tools/look/untrusted/meetings/meetingReadLines';
import { lookResultOf } from './lookResultOf';
import type { LookContext, LookNeed, LookResult } from './threadLookTypes';

type MeetingNeed = Extract<LookNeed, { readonly from: 'meetings' | 'report' | 'said' }>;

type Params = {
  readonly need: MeetingNeed;
  readonly context: LookContext;
};

type OneRead = {
  readonly read: ReportRead;
  readonly hasText: boolean;
};

type ReadParams = {
  readonly need: Exclude<MeetingNeed, { readonly from: 'meetings' }>;
  readonly ask: Parameters<typeof lookReport>[0];
};

const MEETINGS_KEY = 'meetings';
const NO_REPORT = 'This meeting has no report. What was said can still be read, with from said.';
const { noReport, reportFirst } = MEETING_READ_LINES;

const readOne = async ({ need, ask }: ReadParams): Promise<OneRead> => {
  if (need.from === 'said') {
    const said = await lookSaid({ ...ask, args: { ...ask.args, query: need.words } });
    if (said.text !== reportFirst) {
      return { read: said, hasText: true };
    }
  }
  const report = await lookReport(ask);
  return report.text.startsWith(noReport)
    ? { read: { ...report, text: NO_REPORT }, hasText: false }
    : { read: report, hasText: true };
};

export const readMeetingNeed = async ({
  need,
  context: { workspaceId, handles, labels },
}: Params): Promise<LookResult> => {
  const ask = { state: useAppStore.getState(), handles, workspaceId, now: Date.now() };
  if (need.from === 'meetings') {
    const read = await lookMeetings({ ...ask, args: { query: need.words } });
    read.meetings.forEach(({ meeting, title }) => labels.set(meeting, title));
    return lookResultOf({
      source: 'the meetings of the person',
      read,
      isMeeting: true,
      sources: [
        {
          key: MEETINGS_KEY,
          label: 'your meetings',
          read: read.isStillReading === true ? 'part' : 'whole',
          place: null,
          replaces: [],
        },
      ],
    });
  }
  const value = String(handles.entryOf({ handle: need.id })?.value);
  const { read, hasText } = await readOne({
    need,
    ask: { ...ask, args: { meeting: { handle: need.id } } },
  });
  return lookResultOf({
    source: 'a meeting of the person',
    read,
    isMeeting: true,
    sources: [
      {
        key: `meeting:${need.id}`,
        label: read.title ?? labels.get(need.id) ?? 'a meeting',
        read: hasText ? 'whole' : 'none',
        place: { kind: 'meeting', meetingId: brandId<MeetingId>({ value }) },
        replaces: [MEETINGS_KEY],
      },
    ],
  });
};
