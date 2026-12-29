type Params<Value> = {
  readonly read: Promise<Value>;
  readonly timeUp: Promise<void>;
};

export const beforeTimeUp = <Value>({ read, timeUp }: Params<Value>): Promise<Value> =>
  Promise.race([
    read,
    timeUp.then((): never => {
      throw new Error('no answer in time');
    }),
  ]);
