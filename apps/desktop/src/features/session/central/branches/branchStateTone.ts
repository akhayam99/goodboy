import type { WorkState } from '../../../../shared/utils/workStateTone';

export type BranchState = Exclude<WorkState, 'running' | 'needs-you' | 'failed' | 'idle'>;
