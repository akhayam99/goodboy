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

export type SpineNode = {
  readonly id: string;
  readonly lane: SpineLane;
  readonly parentId: string | null;
  readonly state: SpineState;
  readonly isSettled: boolean;
  readonly isRunLane?: boolean;
  readonly laneTone?: SpineLaneTone;
};
