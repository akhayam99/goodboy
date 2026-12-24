import { CalendarScene } from './CalendarScene';

const WIDTH_1280 = 1280;
const WIDTH_1440 = 1440;
const WIDTH_1728 = 1728;

export const CALENDAR_PLACE_SCENES = {
  'calendar-day': () => <CalendarScene variant="day" />,
  'calendar-live': () => <CalendarScene variant="live" />,
  'calendar-open': () => <CalendarScene variant="open" />,
  'calendar-open-late': () => <CalendarScene variant="late" />,
  'calendar-week': () => <CalendarScene variant="week" />,
  'calendar-empty': () => <CalendarScene variant="empty" />,
  'calendar-busy': () => <CalendarScene variant="busy" />,
  'calendar-quiet': () => <CalendarScene variant="quiet" />,
  'calendar-week-1280': () => <CalendarScene variant="week" width={WIDTH_1280} />,
  'calendar-week-1280-dock': () => <CalendarScene variant="week" width={WIDTH_1280} isDockOpen />,
  'calendar-week-1440': () => <CalendarScene variant="week" width={WIDTH_1440} />,
  'calendar-week-1440-dock': () => <CalendarScene variant="week" width={WIDTH_1440} isDockOpen />,
  'calendar-week-1728': () => <CalendarScene variant="week" width={WIDTH_1728} />,
  'calendar-week-1728-dock': () => <CalendarScene variant="week" width={WIDTH_1728} isDockOpen />,
  'calendar-open-1280-dock': () => <CalendarScene variant="open" width={WIDTH_1280} isDockOpen />,
  'calendar-meeting-report': () => <CalendarScene variant="week" isMeetingOpen />,
  'calendar-meeting-failed': () => <CalendarScene variant="week" isMeetingOpen isReportFailed />,
  'calendar-meeting-notes': () => <CalendarScene variant="week" isMeetingOpen meetingTab="notes" />,
  'calendar-meeting-transcript': () => (
    <CalendarScene variant="week" isMeetingOpen meetingTab="transcript" />
  ),
  'calendar-meeting-transcript-line': () => (
    <CalendarScene variant="week" isMeetingOpen meetingTab="transcript" isLinePointed />
  ),
  'calendar-notes-list': () => <CalendarScene variant="week" notesTab="yourList" />,
  'calendar-notes-meetings': () => <CalendarScene variant="week" notesTab="meetings" />,
};
