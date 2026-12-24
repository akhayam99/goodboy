type Params = {
  readonly at: string;
};

type PadParams = {
  readonly value: number;
};

const pad = ({ value }: PadParams): string => String(value).padStart(2, '0');

export const stampOf = ({ at }: Params): string | null => {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const day = `${date.getFullYear()}-${pad({ value: date.getMonth() + 1 })}-${pad({ value: date.getDate() })}`;
  return `${day} ${pad({ value: date.getHours() })}:${pad({ value: date.getMinutes() })}`;
};
