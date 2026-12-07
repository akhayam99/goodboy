import type { ComponentType } from 'react';
import { AgentsCardScene } from './AgentsCardScene';

export const AGENTS_CARD_SCENES = {
  'agents-card-1-running': () => <AgentsCardScene count={1} phase="running" />,
  'agents-card-1-finished': () => <AgentsCardScene count={1} phase="finished" />,
  'agents-card-3-running': () => <AgentsCardScene count={3} phase="running" />,
  'agents-card-3-finished': () => <AgentsCardScene count={3} phase="finished" />,
  'agents-card-10-running': () => <AgentsCardScene count={10} phase="running" />,
  'agents-card-10-finished': () => <AgentsCardScene count={10} phase="finished" />,
} satisfies Readonly<Record<string, ComponentType>>;
