type Params = {
  readonly ms: number;
};

export const waitMs = ({ ms }: Params): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
