import type { ReactNode } from 'react';

export type PaneFrame = {
  readonly title: string;
  readonly meta: ReactNode;
  readonly actions: ReactNode;
  readonly guide?: ReactNode;
  readonly toolbar: ReactNode;
  readonly tabs: ReactNode;
  readonly description?: ReactNode;
};
