import type { KeyboardEventHandler, MouseEventHandler, ReactNode } from 'react';
import type { SpineState } from './spineState';

export type SpineLane = 0 | 1;

export const SPINE_LANE_TONES = ['lead', 'build', 'check', 'explore', 'write'] as const;

export type SpineLaneTone = (typeof SPINE_LANE_TONES)[number];

export type SpineMenu = {
  readonly onContextMenu: MouseEventHandler<HTMLElement>;
  readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
};

export type SpineMenuWrapParams = {
  readonly id: string;
  readonly children: (menu: SpineMenu | null) => ReactNode;
};

export type SpineMenuWrap = (params: SpineMenuWrapParams) => ReactNode;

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
  readonly laneTone?: SpineLaneTone;
  readonly isMarker?: boolean;
};

export type SpineRowData = SpineNode & {
  readonly number: string;
  readonly stateWord: string;
  readonly title: string;
  readonly model: string | null;
  readonly time: ReactNode;
  readonly glyph: ReactNode;
  readonly provider: ReactNode;
  readonly action: ReactNode;
  readonly story: ReactNode;
};
