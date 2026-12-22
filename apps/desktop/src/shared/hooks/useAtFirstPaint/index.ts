import { useState } from 'react';

type Params<Value> = {
  readonly key: string;
  readonly value: Value;
};

export const useAtFirstPaint = <Value>({ key, value }: Params<Value>): Value => {
  const [held, setHeld] = useState<Params<Value>>({ key, value });
  if (held.key !== key) {
    setHeld({ key, value });
    return value;
  }
  return held.value;
};
