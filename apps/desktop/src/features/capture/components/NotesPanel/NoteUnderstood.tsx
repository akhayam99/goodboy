import { useState } from 'react';
import { Button, Chip, ICON_SIZE } from '@goodboy/ui';
import { Bell, RefreshCw } from '@goodboy/ui/icons';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { formatWeekday } from '../../../../shared/utils/time/formatWeekday';
import { dayStartOf } from '../../../calendar/dayStartOf';
import { captureDayOf } from '../../captureDayOf';
import { captureWhenOf } from '../../captureWhenOf';
import { dayMinutesOf } from '../../dayMinutesOf';
import { noteDayOptionsOf } from '../../noteDayOptionsOf';
import { repeatInSentenceOf } from '../../repeat/repeatInSentenceOf';
import { repeatWordsOf } from '../../repeat/repeatWordsOf';
import { MomentField } from './MomentField';
import type { NoteBoxModel } from './useNoteBox';
import { useRingNote } from './useRingNote';

type Props = {
  readonly box: NoteBoxModel;
};

type Pick = 'day' | 'hour' | null;

type ToggleParams = {
  readonly next: Exclude<Pick, null>;
};

type DayParams = {
  readonly day: number;
};

type MinutesParams = {
  readonly minutes: number;
};

const NIGHT_ENDS_AT = 5;
const USUAL_HOURS: ReadonlyArray<number> = [9 * 60, 14 * 60, 18 * 60];

const hourLabelOf = ({ minutes }: MinutesParams): string =>
  formatClock({ at: new Date(2000, 0, 1, 0, minutes).getTime() });

export const NoteUnderstood = ({ box }: Props) => {
  const [pick, setPick] = useState<Pick>(null);
  const [isPickingDay, setIsPickingDay] = useState(false);
  const [isPickingHour, setIsPickingHour] = useState(false);
  const { due, now } = box;
  const isRingNoteShown = useRingNote({
    isReady: due !== null && due.other === null && !due.isMoved,
  });
  if (due === null) {
    return null;
  }
  const { at, other, isMoved, repeatRule } = due;
  const minutes = dayMinutesOf({ at });
  const day = captureDayOf({ at, now });
  const isNight = new Date(now).getHours() < NIGHT_ENDS_AT;
  const dayLabel = isNight && day === 'Tomorrow' ? `${day}, ${formatWeekday({ at })}` : day;
  const hours = [...(other === null ? [] : [other]), ...USUAL_HOURS].filter(
    (hour, index, all) => hour !== minutes && all.indexOf(hour) === index,
  );
  const toggle = ({ next }: ToggleParams): void => {
    setIsPickingDay(false);
    setIsPickingHour(false);
    setPick((current) => (current === next ? null : next));
  };
  const chooseDay = ({ day: next }: DayParams): void => {
    box.chooseDay({ day: next });
    setPick(null);
  };
  const chooseHour = ({ minutes: next }: MinutesParams): void => {
    box.chooseMinutes({ minutes: next });
    setPick(null);
  };
  return (
    <div data-note-understood="" className="flex min-w-0 items-start gap-default">
      <span className="flex h-7 shrink-0 items-center text-info">
        {repeatRule === null ? (
          <Bell size={ICON_SIZE.control} aria-hidden />
        ) : (
          <RefreshCw size={ICON_SIZE.control} aria-hidden />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-tight">
        <p id="note-understood" role="status" className="sr-only">
          {`Reminds you ${captureWhenOf({ at, now, isInSentence: true })}${repeatRule === null ? '' : `, then ${repeatInSentenceOf({ value: repeatRule })}`}`}
        </p>
        <div className="flex min-w-0 items-center gap-tight">
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Day: ${dayLabel}`}
            aria-expanded={pick === 'day'}
            onClick={() => toggle({ next: 'day' })}
          >
            {dayLabel}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Hour: ${formatClock({ at })}`}
            aria-expanded={pick === 'hour'}
            onClick={() => toggle({ next: 'hour' })}
            className="tabular-nums"
          >
            {formatClock({ at })}
          </Button>
          {repeatRule === null ? null : (
            <Chip
              tone="neutral"
              emphasis="subtle"
              bordered={false}
              label={repeatWordsOf({ value: repeatRule })}
              removeLabel="Remind me once"
              onRemove={box.onlyOnce}
            />
          )}
          <span className="min-w-0 flex-1" />
          <Button variant="quiet" size="sm" isFlush onClick={box.notADate}>
            Not a date
          </Button>
        </div>
        {pick === 'day' ? (
          <div role="group" aria-label="Another day" className="flex flex-wrap gap-tight">
            {noteDayOptionsOf({ now }).map((option) => (
              <Button
                key={option.label}
                variant="secondary"
                size="sm"
                aria-pressed={option.day === dayStartOf({ at })}
                onClick={() => chooseDay({ day: option.day })}
              >
                {option.label}
              </Button>
            ))}
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={isPickingDay}
              onClick={() => setIsPickingDay((isOpen) => !isOpen)}
            >
              Pick a day
            </Button>
            {isPickingDay ? (
              <MomentField
                at={at}
                now={now}
                hasDay
                hasHour={false}
                onSet={(next) => chooseDay({ day: dayStartOf({ at: next }) })}
              />
            ) : null}
          </div>
        ) : null}
        {pick === 'hour' ? (
          <div role="group" aria-label="Another hour" className="flex flex-wrap gap-tight">
            {hours.map((hour) => (
              <Button
                key={hour}
                variant="secondary"
                size="sm"
                className="tabular-nums"
                onClick={() => chooseHour({ minutes: hour })}
              >
                {hourLabelOf({ minutes: hour })}
              </Button>
            ))}
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={isPickingHour}
              onClick={() => setIsPickingHour((isOpen) => !isOpen)}
            >
              Other
            </Button>
            {isPickingHour ? (
              <MomentField
                at={at}
                now={now}
                hasDay={false}
                hasHour
                onSet={(next) => chooseHour({ minutes: dayMinutesOf({ at: next }) })}
              />
            ) : null}
          </div>
        ) : null}
        {other === null || pick === 'hour' ? null : (
          <p className="flex items-center text-meta whitespace-pre text-muted-foreground">
            {`${formatClock({ at })}, or `}
            <Button
              variant="fact"
              size="xs"
              isFlush
              className="tabular-nums"
              aria-label={`${hourLabelOf({ minutes: other })} instead`}
              onClick={() => chooseHour({ minutes: other })}
            >
              {hourLabelOf({ minutes: other })}
            </Button>
            ?
          </p>
        )}
        {isMoved ? (
          <p className="text-meta text-muted-foreground">
            That hour has passed today, so it is {day === 'Tomorrow' ? 'tomorrow' : day}.
          </p>
        ) : null}
        {pick === null && isRingNoteShown ? (
          <p className="text-meta text-faint-foreground">Rings only while the app is open.</p>
        ) : null}
      </div>
    </div>
  );
};
