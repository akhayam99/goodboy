import type { ComponentType } from 'react';
import { TerminalSplitScene } from './TerminalSplitScene';

export const DOCK_TERMINAL_SPLIT_SCENES = {
  'dock-terminal-split': () => <TerminalSplitScene state="split" theme="dark" />,
  'dock-terminal-split-light': () => <TerminalSplitScene state="split" theme="light" />,
  'dock-terminal-tear': () => <TerminalSplitScene state="tear" theme="dark" />,
  'dock-terminal-tear-light': () => <TerminalSplitScene state="tear" theme="light" />,
} satisfies Readonly<Record<string, ComponentType>>;
