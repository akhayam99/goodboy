const tails = new Map<string, Promise<void>>();

type Params<Result> = {
  readonly mountIds: ReadonlyArray<string>;
  readonly run: () => Promise<Result>;
};

type Hold = Readonly<{ mountId: string; tail: Promise<void>; release: () => void }>;

type HoldParams = {
  readonly mountId: string;
};

const holdOf = async ({ mountId }: HoldParams): Promise<Hold> => {
  const previous = tails.get(mountId) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const mine = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => mine);
  tails.set(mountId, tail);
  await previous;
  return { mountId, tail, release };
};

export const withMountsReserved = async <Result>({
  mountIds,
  run,
}: Params<Result>): Promise<Result> => {
  const holds: Array<Hold> = [];
  try {
    for (const mountId of [...new Set(mountIds)].sort()) {
      holds.push(await holdOf({ mountId }));
    }
    return await run();
  } finally {
    for (const hold of holds) {
      hold.release();
      if (tails.get(hold.mountId) === hold.tail) {
        tails.delete(hold.mountId);
      }
    }
  }
};
