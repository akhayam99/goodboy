import type { ReactNode } from 'react';
import type { SpineState } from './spineState';

export type SpineLane = 0 | 1;

export type SpineIdParams = {
  readonly id: string;
};

export type SpineOpenParams = {
  readonly id: string | null;
};

export type SpineNode = {
  readonly id: string;
  readonly lane: SpineLane;
  readonly parentId: string | null;
  readonly state: SpineState;
  readonly isSettled: boolean;
  readonly isRunLane?: boolean;
};

export type SpineRowData = SpineNode & {
  readonly number: string;
  readonly stateWord: string;
  readonly title: string;
  readonly model: string | null;
  readonly time: string | null;
  readonly glyph: ReactNode;
  readonly provider: ReactNode;
  readonly action: ReactNode;
  readonly story: ReactNode;
};
