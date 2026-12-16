type Params<T> = {
  readonly items: ReadonlyArray<T>;
  readonly lanes: number;
  readonly work: (item: T) => Promise<void>;
};

export const runPool = async <T>({ items, lanes, work }: Params<T>): Promise<void> => {
  const queue = [...items];
  const lane = async (): Promise<void> => {
    const next = queue.shift();
    if (next === undefined) {
      return;
    }
    await work(next);
    await lane();
  };
  await Promise.all(Array.from({ length: lanes }, () => lane()));
};
