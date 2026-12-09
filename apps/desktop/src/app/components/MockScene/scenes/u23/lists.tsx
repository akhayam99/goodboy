import type { ComponentType } from 'react';
import { AgentPageScene } from './AgentPageScene';
import { ArtifactsRowsScene } from './ArtifactsRowsScene';
import { ScriptsRowsScene } from './ScriptsRowsScene';

export const U23_LISTS_SCENES: Readonly<Record<string, ComponentType>> = {
  'agent-running-stop': () => <AgentPageScene isRunning />,
  'artifacts-rows': () => <ArtifactsRowsScene />,
  'artifacts-toolbar-dark': () => <ArtifactsRowsScene theme="dark" isWireframeFree />,
  'artifacts-toolbar-light': () => <ArtifactsRowsScene theme="light" isWireframeFree />,
  'scripts-rows': ScriptsRowsScene,
};
