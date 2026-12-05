import type { ComponentType } from 'react';
import { C08RunScene } from '../u25/C08RunScene';
import { seedRunsEmpty } from './runsListSeed';

export const U36_RUNS_LIST_SCENES = {
  'u36-p14-runs-empty': () => (
    <C08RunScene state="working" selection="list" extra={seedRunsEmpty} />
  ),
} satisfies Readonly<Record<string, ComponentType>>;
