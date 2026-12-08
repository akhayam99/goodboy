import type { ComponentType } from 'react';
import { AgentTreeScene } from './AgentTreeScene';

export const AGENT_TREE_SCENES = {
  'run-page-lead-tree': () => <AgentTreeScene theme="dark" />,
  'run-page-lead-tree-light': () => <AgentTreeScene theme="light" />,
} satisfies Readonly<Record<string, ComponentType>>;
