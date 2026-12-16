import type { ReactNode } from 'react';
import type { SpineDotTone } from './SpineDot';
import type { SpineState } from './spineState';
import type { SpineLaneTone } from './spineTypes';

export type SpineEventTone = Exclude<SpineDotTone, 'fact'>;

type SpineTrailData = {
  readonly action?: ReactNode;
  readonly verbs?: ReactNode;
};

export type SpineEventData = SpineTrailData & {
  readonly id: string;
  readonly time: string;
  readonly tone: SpineEventTone;
  readonly content: ReactNode;
};

export type SpineFactData = SpineTrailData & {
  readonly kind: 'fact';
  readonly id: string;
  readonly time: string;
  readonly content: ReactNode;
};

export type SpineDayData = {
  readonly kind: 'day';
  readonly id: string;
  readonly label: string;
};

export type SpineRunData = SpineTrailData & {
  readonly kind: 'run';
  readonly id: string;
  readonly state: SpineState;
  readonly stateWord: string;
  readonly title: string;
  readonly meta: ReactNode;
  readonly time: string;
  readonly isUnread?: boolean;
  readonly laneTone?: SpineLaneTone;
  readonly events: ReadonlyArray<SpineEventData>;
};

export type ActivitySpineItem = SpineDayData | SpineFactData | SpineRunData;
