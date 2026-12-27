type Params = {
  readonly day: Date;
  readonly minutes: number;
};

export const clockOnDay = ({ day, minutes }: Params): number =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes).getTime();
