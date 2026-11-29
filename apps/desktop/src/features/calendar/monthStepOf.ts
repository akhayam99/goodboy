type Params = {
  readonly month: number;
  readonly direction: -1 | 1;
};

export const monthStepOf = ({ month, direction }: Params): number => {
  const date = new Date(month);
  return new Date(date.getFullYear(), date.getMonth() + direction, 1).getTime();
};
