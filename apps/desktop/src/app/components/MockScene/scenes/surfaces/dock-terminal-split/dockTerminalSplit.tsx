import type { ComponentType } from 'react';
import { DockLiveLanded } from '../../u49/DockLiveLanded';
import { TerminalSplitScene } from './TerminalSplitScene';

export const DOCK_TERMINAL_SPLIT_SCENES = {
  'dock-terminal-split': () => <TerminalSplitScene state="split" theme="dark" />,
  'dock-terminal-split-light': () => <TerminalSplitScene state="split" theme="light" />,
  'dock-terminal-tear': () => <TerminalSplitScene state="tear" theme="dark" />,
  'dock-terminal-tear-live': () => (
    <DockLiveLanded selector="[data-dock-pane]:not([data-dock-pane='terminal'])">
      <TerminalSplitScene state="tear" theme="dark" />
    </DockLiveLanded>
  ),
  'dock-terminal-tear-live-light': () => (
    <DockLiveLanded selector="[data-dock-pane]:not([data-dock-pane='terminal'])">
      <TerminalSplitScene state="tear" theme="light" />
    </DockLiveLanded>
  ),
  'dock-terminal-tear-light': () => <TerminalSplitScene state="tear" theme="light" />,
} satisfies Readonly<Record<string, ComponentType>>;
