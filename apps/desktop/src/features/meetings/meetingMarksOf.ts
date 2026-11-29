export const MEETING_MARK_KINDS = ['live', 'notes', 'transcript', 'report'] as const;
export type MeetingMarkKind = (typeof MEETING_MARK_KINDS)[number];

export type MeetingMark = Readonly<{
  kind: MeetingMarkKind;
  label: string;
  isLive: boolean;
}>;

export const MEETING_MARKS_MAX = 3;

const LABELS = new Map<MeetingMarkKind, string>([
  ['live', 'Transcribing now'],
  ['notes', 'Notes'],
  ['transcript', 'Transcript'],
  ['report', 'Report'],
]);

type Params = {
  readonly hasNotes: boolean;
  readonly hasTranscript: boolean;
  readonly hasReport: boolean;
  readonly isTranscribing: boolean;
};

export const meetingMarksOf = ({
  hasNotes,
  hasTranscript,
  hasReport,
  isTranscribing,
}: Params): ReadonlyArray<MeetingMark> => {
  const present = new Map<MeetingMarkKind, boolean>([
    ['live', isTranscribing],
    ['notes', hasNotes],
    ['transcript', hasTranscript],
    ['report', hasReport],
  ]);
  return MEETING_MARK_KINDS.filter((kind) => present.get(kind) === true)
    .slice(0, MEETING_MARKS_MAX)
    .map((kind) => ({ kind, label: LABELS.get(kind) ?? kind, isLive: kind === 'live' }));
};
