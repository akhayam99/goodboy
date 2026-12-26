import { createContext } from 'react';

type ChooseParams = {
  readonly id: string;
};

export type DecisionList = Readonly<{
  openId: string | null;
  count: number;
  isAskerHidden?: boolean;
  choose: (params: ChooseParams) => void;
}>;

export const DecisionListContext = createContext<DecisionList | null>(null);
