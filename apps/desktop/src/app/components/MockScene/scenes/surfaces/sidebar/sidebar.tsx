import type { ComponentType } from 'react';
import { SidebarDragScene } from './SidebarDragScene';
import { SidebarScene } from './SidebarScene';

export const U31_SIDEBAR_SCENES = {
  'sidebar-drag': () => <SidebarDragScene />,
  'u31-sidebar': () => <SidebarScene />,
} satisfies Readonly<Record<string, ComponentType>>;
