type Params = {
  readonly done: number;
  readonly total: number;
};

export const stepsCountTextOf = ({ done, total }: Params): string => `${done} of ${total} steps`;
