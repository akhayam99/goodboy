type Params = {
  readonly at: number;
};

const HOUR_MINUTES = 60;

export const dayMinutesOf = ({ at }: Params): number => {
  const date = new Date(at);
  return date.getHours() * HOUR_MINUTES + date.getMinutes();
};
