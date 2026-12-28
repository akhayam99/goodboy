type Params = {
  readonly read: Promise<unknown>;
  readonly limitMs?: number;
};

const READ_LIMIT_MS = 3000;

export const withinLimit = ({ read, limitMs = READ_LIMIT_MS }: Params): Promise<unknown> => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, limitMs);
  });
  return Promise.race([read, limit]).finally(() => {
    if (timer !== null) {
      clearTimeout(timer);
    }
  });
};
