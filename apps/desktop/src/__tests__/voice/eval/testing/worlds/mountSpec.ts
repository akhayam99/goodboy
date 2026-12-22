import type { Project, Session } from '@goodboy/types';

export type MountSpec = {
  readonly id: string;
  readonly session: Session;
  readonly project: Project;
  readonly branch: string;
  readonly path: string;
  readonly ahead: number;
  readonly behind: number;
  readonly unpushed: number;
  readonly unmerged?: number;
  readonly isRebasing?: boolean;
  readonly request?: 'open' | 'merged';
  readonly commentCount?: number;
  readonly isDetached?: boolean;
};
