const MAX_RUNNING = 2;

const waiting: Array<() => void> = [];
let runningCount = 0;

const startNext = (): void => {
  if (runningCount >= MAX_RUNNING) {
    return;
  }
  const start = waiting.shift();
  if (start === undefined) {
    return;
  }
  runningCount += 1;
  start();
};

type Params<T> = {
  readonly read: () => Promise<T>;
  readonly isFirst?: boolean;
};

export const limitSlackRead = async <T>({ read, isFirst = false }: Params<T>): Promise<T> => {
  await new Promise<void>((resolve) => {
    const place = isFirst ? 0 : waiting.length;
    waiting.splice(place, 0, resolve);
    startNext();
  });
  try {
    return await read();
  } finally {
    runningCount -= 1;
    startNext();
  }
};
