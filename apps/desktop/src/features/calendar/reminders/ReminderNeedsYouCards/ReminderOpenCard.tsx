import type { ReminderEntry } from '@goodboy/types';
import { CaptureLineOpen } from '../../../capture/captureSurfaces';

type Props = {
  readonly reminder: ReminderEntry;
  readonly now: number;
  readonly onClose: () => void;
};

export const ReminderOpenCard = ({ reminder, now, onClose }: Props) => (
  <div
    data-board-card={reminder.id}
    className="flex min-w-0 shrink-0 rounded-lg bg-subtle p-default"
  >
    <CaptureLineOpen entry={reminder} now={now} onClose={onClose} />
  </div>
);
