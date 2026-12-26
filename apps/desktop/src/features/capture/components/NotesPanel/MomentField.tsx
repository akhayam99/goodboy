import { useId, useState, type FormEvent } from 'react';
import { Button, Input } from '@goodboy/ui';
import { dayStartOf } from '../../../calendar/dayStartOf';

type Props = {
  readonly at: number;
  readonly now: number;
  readonly hasDay: boolean;
  readonly hasHour: boolean;
  readonly onSet: (at: number) => void;
};

type AtParams = {
  readonly at: number;
};

type SubmitParams = {
  readonly event: FormEvent;
};

type PadParams = {
  readonly value: number;
  readonly length?: number;
};

const padded = ({ value, length = 2 }: PadParams): string => String(value).padStart(length, '0');

const dayValueOf = ({ at }: AtParams): string => {
  const date = new Date(at);
  return [
    padded({ value: date.getFullYear(), length: 4 }),
    padded({ value: date.getMonth() + 1 }),
    padded({ value: date.getDate() }),
  ].join('-');
};

const hourValueOf = ({ at }: AtParams): string => {
  const date = new Date(at);
  return `${padded({ value: date.getHours() })}:${padded({ value: date.getMinutes() })}`;
};

export const MomentField = ({ at, now, hasDay, hasHour, onSet }: Props) => {
  const id = useId();
  const [day, setDay] = useState(() => dayValueOf({ at }));
  const [hour, setHour] = useState(() => hourValueOf({ at }));
  const chosen = new Date(`${day}T${hour}`).getTime();
  const isPast =
    hasDay && !Number.isNaN(chosen) && chosen < (hasHour ? now : dayStartOf({ at: now }));
  const isReady = !Number.isNaN(chosen) && !isPast;
  const submit = ({ event }: SubmitParams): void => {
    event.preventDefault();
    if (isReady) {
      onSet(chosen);
    }
  };
  return (
    <form
      onSubmit={(event) => submit({ event })}
      className="flex min-w-0 flex-wrap items-center gap-tight"
    >
      {hasDay ? (
        <Input
          type="date"
          aria-label="Day"
          value={day}
          min={dayValueOf({ at: now })}
          onChange={(event) => setDay(event.target.value)}
          className="w-36"
        />
      ) : null}
      {hasHour ? (
        <Input
          type="time"
          aria-label="Hour"
          value={hour}
          onChange={(event) => setHour(event.target.value)}
          className="w-24"
        />
      ) : null}
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        disabled={!isReady}
        aria-describedby={isPast ? id : undefined}
      >
        Set
      </Button>
      {isPast ? (
        <span id={id} className="text-meta text-warning">
          That time has passed.
        </span>
      ) : null}
    </form>
  );
};
