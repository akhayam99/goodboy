import { createContext } from 'react';
import type { DockDragStart } from './dockDragContext';
import type { DockMoveTarget } from './dockMoveTarget';

export type DockIntakeDrop = {
  readonly target: DockMoveTarget | null;
};

export type DockIntake = {
  readonly key: string;
  readonly title: string;
  readonly isOpen: boolean;
  readonly onDrop: (params: DockIntakeDrop) => void | Promise<boolean>;
};

export type DockIntakeStart = DockDragStart & {
  readonly intake: DockIntake;
};

export type DockIntakeLift = {
  readonly intake: DockIntake;
  readonly element: HTMLElement;
};

export type DockIntakeSource = {
  readonly start: (params: DockIntakeStart) => void;
  readonly lift: (params: DockIntakeLift) => void;
};

export const DockIntakeContext = createContext<DockIntakeSource | null>(null);
