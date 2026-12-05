import { baselineUpdateRefusalOf } from './baselineUpdateRefusalOf';

export const setup = (): void => {
  const refusal = baselineUpdateRefusalOf({ env: process.env });
  if (refusal !== null) {
    throw new Error(refusal);
  }
};
