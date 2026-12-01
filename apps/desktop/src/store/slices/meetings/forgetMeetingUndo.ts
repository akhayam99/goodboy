import type { MeetingId } from '@goodboy/types';
import type { SetFn } from '../../slice-types';
import { meetingsWrites } from './meetingsWrites';

type Params = {
  readonly set: SetFn;
  readonly meetingId: MeetingId;
};

export const forgetMeetingUndo = ({ set, meetingId }: Params): void => {
  const timer = meetingsWrites.undoTimers.get(meetingId);
  if (timer !== undefined) {
    clearTimeout(timer);
    meetingsWrites.undoTimers.delete(meetingId);
  }
  set((state) => {
    if (state.meetingUndos[meetingId] === undefined) {
      return {};
    }
    const kept = { ...state.meetingUndos };
    Reflect.deleteProperty(kept, meetingId);
    return { meetingUndos: kept };
  });
};
