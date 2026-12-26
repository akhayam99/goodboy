import type { MeetingPageDetail } from '../../store/slices/meetings/state';
import { meetingMarkdownOf } from './meetingMarkdownOf';
import { speakerNamesOf } from './transcriptOf';

type Params = {
  readonly detail: MeetingPageDetail;
};

export const meetingDetailMarkdownOf = ({ detail }: Params): string =>
  meetingMarkdownOf({
    meeting: detail.state.meeting,
    notes: detail.notes,
    lines: detail.lines,
    names: speakerNamesOf({ speakers: detail.speakers }),
    report: detail.report,
  });
