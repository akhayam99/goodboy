import type { ReactNode } from 'react';

export type PickRowItem = {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly end?: ReactNode;
};
