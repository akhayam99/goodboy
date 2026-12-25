import type { ComponentType } from 'react';
import { AgentRowsScene } from './AgentRowsScene';

export const AGENT_ROWS_SCENES = {
  'agent-rows-pushes': () => <AgentRowsScene stage="pushes" />,
  'agent-rows-pushes-360': () => <AgentRowsScene stage="pushes" isNarrow />,
  'agent-rows-states': () => <AgentRowsScene stage="states" />,
  'agent-rows-states-360': () => <AgentRowsScene stage="states" isNarrow />,
  'agent-rows-story': () => <AgentRowsScene stage="story" />,
  'agent-rows-story-360': () => <AgentRowsScene stage="story" isNarrow />,
  'agent-rows-work': () => <AgentRowsScene stage="work" />,
  'agent-rows-work-360': () => <AgentRowsScene stage="work" isNarrow />,
} satisfies Readonly<Record<string, ComponentType>>;
