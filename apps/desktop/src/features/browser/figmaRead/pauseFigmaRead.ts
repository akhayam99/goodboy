type Params = {
  readonly ms: number;
};

export const pauseFigmaRead = ({ ms }: Params): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
