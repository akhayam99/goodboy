import type { ComponentType } from 'react';
import { MergedScene } from './MergedScene';
import { MonitorFrameScene } from './MonitorFrameScene';
import { ShellsScene } from './ShellsScene';
import { BottomTerminalScene } from './BottomTerminalScene';

export const DOCK_CHROME_SCENES = {
  'dock-chrome-monitor': () => <MonitorFrameScene />,
  'dock-chrome-merged': () => <MergedScene />,
  'dock-chrome-shells': () => <ShellsScene />,
  'dock-chrome-bottom-terminal': () => <BottomTerminalScene />,
} satisfies Readonly<Record<string, ComponentType>>;
