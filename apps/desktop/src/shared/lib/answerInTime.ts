type Params<Value> = {
  readonly promise: Promise<Value>;
  readonly ms: number;
  readonly message: string;
};

export const answerInTime = async <Value>({
  promise,
  ms,
  message,
}: Params<Value>): Promise<Value> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  try {
    return await Promise.race([promise, late]);
  } finally {
    clearTimeout(timer);
  }
};
