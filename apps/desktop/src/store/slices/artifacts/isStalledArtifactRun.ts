import type { Agent } from '@goodboy/types';

const RECOVERABLE_KINDS: ReadonlyArray<Agent['kind']> = ['wireframe', 'report'];
const TERMINAL: ReadonlyArray<Agent['status']> = ['completed', 'failed', 'skipped'];

type Params = {
  readonly agent: Agent;
};

export const isStalledArtifactRun = ({ agent }: Params): boolean =>
  RECOVERABLE_KINDS.includes(agent.kind) &&
  agent.deletedAt == null &&
  !TERMINAL.includes(agent.status);
