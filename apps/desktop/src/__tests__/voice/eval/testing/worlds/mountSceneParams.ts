import type { WorldParams } from './caseWorld';

export type MountSceneParams = Omit<WorldParams, 'commandId'>;
