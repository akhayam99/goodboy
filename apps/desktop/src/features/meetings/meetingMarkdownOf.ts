import type { Meeting, MeetingReport, MeetingTranscriptLine, ReminderEntry } from '@goodboy/types';
import { formatDateTime } from '../../shared/utils/time/formatDateTime';
import { SPEAKER_COPY } from './components/transcript/speakerCopy';
import { offsetLabelOf, speakerLabelOf } from './transcriptOf';

type Params = {
  readonly meeting: Meeting;
  readonly notes: ReadonlyArray<ReminderEntry>;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
  readonly report: MeetingReport | null;
};

export const meetingMarkdownOf = ({ meeting, notes, lines, names, report }: Params): string => {
  const parts: Array<string> = [
    `# ${meeting.titleSnapshot}`,
    formatDateTime({ at: meeting.startAt }),
  ];
  if (report !== null && report.summary.trim() !== '') {
    parts.push('## Report', report.summary.trim());
  }
  if (notes.length > 0) {
    parts.push('## Notes', notes.map((note) => `- ${note.text}`).join('\n'));
  }
  if (lines.length > 0) {
    const isMatched = lines.some((line) => line.channel === 'call' && line.speakerKey !== null);
    parts.push(
      '## Transcript',
      ...(isMatched ? [`_${SPEAKER_COPY.autoNote}_`] : []),
      lines
        .map(
          (line) =>
            `[${offsetLabelOf({ ms: line.startMs })}] ${speakerLabelOf({ line, names })}: ${line.text}`,
        )
        .join('\n'),
    );
  }
  return `${parts.join('\n\n')}\n`;
};
