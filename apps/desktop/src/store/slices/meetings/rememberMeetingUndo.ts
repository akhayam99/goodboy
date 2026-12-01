import type { SetFn } from '../../slice-types';
import { forgetMeetingUndo } from './forgetMeetingUndo';
import { meetingsWrites } from './meetingsWrites';
import type { MeetingUndo } from './state';

type Params = {
  readonly set: SetFn;
  readonly undo: MeetingUndo;
};

export const rememberMeetingUndo = ({ set, undo }: Params): void => {
  const { meetingId } = undo;
  forgetMeetingUndo({ set, meetingId });
  set((state) => ({ meetingUndos: { ...state.meetingUndos, [meetingId]: undo } }));
  meetingsWrites.undoTimers.set(
    meetingId,
    setTimeout(() => forgetMeetingUndo({ set, meetingId }), meetingsWrites.undoMs),
  );
};
