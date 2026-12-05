import type { ComponentType } from 'react';
import { C08RunScene } from '../u25/C08RunScene';
import { seedWorkArtifacts } from './workByBranchSeed';

export const U36_WORK_BY_BRANCH_SCENES = {
  'u36-c19-artifacts-by-branch': () => (
    <C08RunScene state="working" selection="list" extra={seedWorkArtifacts} />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
