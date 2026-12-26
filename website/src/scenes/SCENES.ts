import type { ReactNode } from 'react';
import { BoardScene } from './BoardScene';
import { ContextScene } from './ContextScene';
import { PlanScene } from './PlanScene';
import { ReposScene } from './ReposScene';
import { ReviewScene } from './ReviewScene';
import { SpendScene } from './SpendScene';
import { StepsScene } from './StepsScene';
import { StorageScene } from './StorageScene';
import { TasksScene } from './TasksScene';
import { TeamScene } from './TeamScene';
import { TerminalScene } from './TerminalScene';

export const SCENES = {
  board: BoardScene,
  context: ContextScene,
  plan: PlanScene,
  repos: ReposScene,
  review: ReviewScene,
  spend: SpendScene,
  steps: StepsScene,
  storage: StorageScene,
  tasks: TasksScene,
  team: TeamScene,
  terminal: TerminalScene,
} as const satisfies Record<string, () => ReactNode>;

export type SceneId = keyof typeof SCENES;
