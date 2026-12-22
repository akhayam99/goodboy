import type { WorldBuilder } from './caseWorld';
import { MOUNT_BRANCH_SCENES } from './mountBranchScenes';
import { MOUNT_STORAGE_SCENES } from './mountStorageScenes';
import { MOUNT_TOOL_SCENES } from './mountToolScenes';

const SCENES = { ...MOUNT_BRANCH_SCENES, ...MOUNT_STORAGE_SCENES, ...MOUNT_TOOL_SCENES };

export const mountWorld: WorldBuilder = ({ fx, evalCase, commandId }) =>
  SCENES[commandId]?.({ fx, evalCase }) ?? null;
