import type { ReactNode } from 'react';

export type ProjectRowState = {
  readonly mark: ReactNode;
  readonly action: ReactNode;
  readonly note: string | null;
};
