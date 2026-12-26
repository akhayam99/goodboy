import type { CSSProperties } from 'react';

type StepStyle = CSSProperties & {
  readonly '--n': number;
};

type Params = {
  readonly n: number;
};

export const stepStyle = ({ n }: Params): StepStyle => ({ '--n': n });
