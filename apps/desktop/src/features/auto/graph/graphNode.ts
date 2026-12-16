import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import type { AutoRefusal } from '../../../store/slices/auto-view/state';

export type GraphNode = Readonly<{
  key: string;
  kind: 'attempts' | 'refusal' | 'agent';
  createdAt: number;
  order: number;
  attempts: ReadonlyArray<AutoDelegation>;
  refusal: AutoRefusal | null;
  agent: Agent | null;
  spawnRunId: string | null;
  fixedParentKey: string | null;
  isFixedParent: boolean;
  source: 'lead' | 'agent' | 'answer' | 'adopted';
}>;
