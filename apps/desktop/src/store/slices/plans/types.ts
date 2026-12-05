import type { AgentId } from '@goodboy/types';

export type { SetFn, GetFn } from '../../slice-types';

export type RunPlanResult =
  | Readonly<{ kind: 'started'; agentId: AgentId }>
  | Readonly<{ kind: 'refused'; reason: string | null }>;
