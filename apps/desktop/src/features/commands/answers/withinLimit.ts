type Params = {
  readonly read: Promise<unknown>;
};

const READ_LIMIT_MS = 3000;

export const withinLimit = ({ read }: Params): Promise<unknown> => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, READ_LIMIT_MS);
  });
  return Promise.race([read, limit]).finally(() => {
    if (timer !== null) {
      clearTimeout(timer);
    }
  });
};
