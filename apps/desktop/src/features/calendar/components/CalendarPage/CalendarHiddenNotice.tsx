import { Button, Notice } from '@goodboy/ui';

type Props = {
  readonly count: number;
  readonly onChoose: () => void;
};

export const CalendarHiddenNotice = ({ count, onChoose }: Props) => (
  <Notice
    tone="warning"
    placement="inline"
    role="status"
    title={
      count === 1
        ? '1 meeting is hidden by your calendar settings'
        : `${count} meetings are hidden by your calendar settings`
    }
    actions={
      <Button size="sm" variant="secondary" onClick={onChoose}>
        Choose calendars
      </Button>
    }
  />
);
