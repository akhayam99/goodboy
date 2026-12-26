import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { seedBoardCrowd } from './seedBoardCrowd';
import { seedBoardNone } from './seedBoardNone';
import { seedBoardOne } from './seedBoardOne';

export const BOARD_LOAD_SCENES = {
  'board-load-none': () => <BoardShellScene afterSeed={seedBoardNone} />,
  'board-load-one': () => <BoardShellScene afterSeed={seedBoardOne} />,
  'board-load-crowd': () => <BoardShellScene afterSeed={seedBoardCrowd} />,
} satisfies Readonly<Record<string, ComponentType>>;
