import { countNoun } from '../../shared/utils/countNoun';
import { formatDayMonth } from '../../shared/utils/time/formatDayMonth';
import { retentionLineOf } from './copy/retentionLineOf';
import type { MeetingState } from './meetingStateOf';

export type MeetingChip = Readonly<{
  key: 'live' | 'notes' | 'transcript' | 'report' | 'expiry';
  text: string;
  isLive: boolean;
}>;

type Params = {
  readonly state: MeetingState;
};

export const meetingChipsOf = ({ state }: Params): ReadonlyArray<MeetingChip> => {
  const chips: Array<MeetingChip> = [];
  if (state.isTranscribing) {
    chips.push({ key: 'live', text: 'Transcribing now', isLive: true });
  }
  if (state.noteCount > 0) {
    chips.push({
      key: 'notes',
      text: countNoun({ count: state.noteCount, one: 'note' }),
      isLive: false,
    });
  }
  if (state.transcriptMinutes !== null) {
    chips.push({
      key: 'transcript',
      text: `Transcript ${state.transcriptMinutes} min`,
      isLive: false,
    });
  }
  if (state.hasReport) {
    chips.push({ key: 'report', text: 'Report', isLive: false });
  }
  if (state.expiresAt !== null) {
    chips.push({
      key: 'expiry',
      text: retentionLineOf({ deletedOn: formatDayMonth({ at: state.expiresAt }) }),
      isLive: false,
    });
  }
  return chips;
};
