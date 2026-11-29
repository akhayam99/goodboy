import { ICON_SIZE, StatusDot } from '@goodboy/ui';
import { ListChecks, NotebookText, ScrollText } from '@goodboy/ui/icons';
import type { MeetingMarkKind } from '../meetingMarksOf';

type Props = {
  readonly kind: MeetingMarkKind;
};

export const MeetingMarkIcon = ({ kind }: Props) => {
  if (kind === 'live') {
    return <StatusDot tone="danger" size="sm" pulsing />;
  }
  if (kind === 'notes') {
    return <NotebookText size={ICON_SIZE.row} aria-hidden />;
  }
  if (kind === 'transcript') {
    return <ScrollText size={ICON_SIZE.row} aria-hidden />;
  }
  return <ListChecks size={ICON_SIZE.row} aria-hidden />;
};
