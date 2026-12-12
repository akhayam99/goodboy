import { createContext } from 'react';

export type SetLiftParams = {
  readonly id: string;
  readonly bottom: number | null;
};

export type ToastLiftValue = {
  setLift: (params: SetLiftParams) => void;
};

export const ToastLiftContext = createContext<ToastLiftValue | null>(null);
