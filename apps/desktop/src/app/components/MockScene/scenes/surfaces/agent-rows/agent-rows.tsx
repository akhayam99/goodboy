import type { ComponentType } from 'react';
import { AgentRowsScene } from './AgentRowsScene';

export const AGENT_ROWS_SCENES = {
  'agent-rows-asks': () => <AgentRowsScene stage="asks" />,
  'agent-rows-asks-360': () => <AgentRowsScene stage="asks" isNarrow />,
  'agent-rows-command': () => <AgentRowsScene stage="command" />,
  'agent-rows-command-360': () => <AgentRowsScene stage="command" isNarrow />,
  'agent-rows-own-page': () => <AgentRowsScene stage="asks" shownKey="write" />,
  'agent-rows-own-page-360': () => <AgentRowsScene stage="asks" shownKey="write" isNarrow />,
  'agent-rows-own-push': () => <AgentRowsScene stage="pushes" shownKey="write" />,
  'agent-rows-own-push-360': () => <AgentRowsScene stage="pushes" shownKey="write" isNarrow />,
  'agent-rows-pushes': () => <AgentRowsScene stage="pushes" />,
  'agent-rows-pushes-360': () => <AgentRowsScene stage="pushes" isNarrow />,
  'agent-rows-states': () => <AgentRowsScene stage="states" />,
  'agent-rows-states-360': () => <AgentRowsScene stage="states" isNarrow />,
  'agent-rows-story': () => <AgentRowsScene stage="story" />,
  'agent-rows-story-360': () => <AgentRowsScene stage="story" isNarrow />,
  'agent-rows-work': () => <AgentRowsScene stage="work" />,
  'agent-rows-work-360': () => <AgentRowsScene stage="work" isNarrow />,
} satisfies Readonly<Record<string, ComponentType>>;
