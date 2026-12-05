import type { ComponentType } from 'react';
import { P10RightDockScene } from './P10RightDockScene';

export const U39_P10_SCENES = {
  'ux39-p10-board': () => <P10RightDockScene context="board" view="board" held={null} />,
  'ux39-p10-session': () => <P10RightDockScene context="session" view="session" held={null} />,
  'ux39-p11-browser-session': () => (
    <P10RightDockScene context="session" view="session" held="browser" />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
