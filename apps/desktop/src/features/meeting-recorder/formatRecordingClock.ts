type Params = {
  readonly ms: number;
};

const SECOND = 1_000;
const MINUTE = 60;
const HOUR = 60;

type DigitsParams = {
  readonly value: number;
};

const twoDigits = ({ value }: DigitsParams): string => String(value).padStart(2, '0');

export const formatRecordingClock = ({ ms }: Params): string => {
  const total = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / SECOND)) : 0;
  const seconds = total % MINUTE;
  const minutes = Math.floor(total / MINUTE) % HOUR;
  const hours = Math.floor(total / (MINUTE * HOUR));
  if (hours > 0) {
    return `${hours}:${twoDigits({ value: minutes })}:${twoDigits({ value: seconds })}`;
  }
  return `${twoDigits({ value: minutes })}:${twoDigits({ value: seconds })}`;
};
