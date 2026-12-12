import type { MeetingTranscriptLine } from '@goodboy/types';
import { offsetLabelOf } from '../../transcriptOf';

type Props = {
  readonly line: MeetingTranscriptLine;
};

export const TranscriptLine = ({ line }: Props) => (
  <li className="flex min-w-0 gap-default text-body">
    <span className="w-12 shrink-0 text-meta tabular-nums text-faint-foreground">
      {offsetLabelOf({ ms: line.startMs })}
    </span>
    <span className="min-w-0 flex-1 px-2 text-foreground">{line.text}</span>
  </li>
);
