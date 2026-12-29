type Params<Value> = {
  readonly read: Promise<Value>;
  readonly limitMs?: number;
};

const HOST_LIMIT_MS = 6000;

export const withDeadline = <Value>({
  read,
  limitMs = HOST_LIMIT_MS,
}: Params<Value>): Promise<Value> => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('no answer in time')), limitMs);
  });
  return Promise.race([read, deadline]).finally(() => {
    if (timer !== null) {
      clearTimeout(timer);
    }
  });
};
