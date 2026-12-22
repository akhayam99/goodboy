import { useState } from 'react';

type Params<Value> = {
  readonly value: Value;
  readonly isHeld: boolean;
};

export const useHeldValue = <Value>({ value, isHeld }: Params<Value>): Value => {
  const [frozen, setFrozen] = useState<{ readonly value: Value } | null>(null);
  if (isHeld && frozen === null) {
    setFrozen({ value });
  }
  if (!isHeld && frozen !== null) {
    setFrozen(null);
  }
  return isHeld && frozen !== null ? frozen.value : value;
};
