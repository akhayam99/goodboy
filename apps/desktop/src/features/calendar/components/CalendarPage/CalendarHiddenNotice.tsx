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
    title="Your meetings are hidden"
    body={
      count === 1
        ? '1 meeting sits in a calendar set to Hide.'
        : `${count} meetings sit in calendars set to Hide.`
    }
    actions={
      <Button size="sm" variant="secondary" onClick={onChoose}>
        Choose calendars
      </Button>
    }
  />
);
