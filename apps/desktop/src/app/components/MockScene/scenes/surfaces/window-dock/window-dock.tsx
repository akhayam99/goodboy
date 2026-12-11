import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { openAskWithNoSession } from './openAskWithNoSession';
import { openTerminalWithElsewhere } from './openTerminalWithElsewhere';

export const WINDOW_DOCK_SCENES = {
  'window-dock-board-ask': () => <BoardShellScene afterSeed={openAskWithNoSession} />,
  'window-dock-board-terminal': () => <BoardShellScene afterSeed={openTerminalWithElsewhere} />,
} satisfies Readonly<Record<string, ComponentType>>;
