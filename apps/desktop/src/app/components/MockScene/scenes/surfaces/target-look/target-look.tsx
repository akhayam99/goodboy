import type { ComponentType } from 'react';
import { AgentPageScene } from './AgentPageScene';
import { LeadPageScene } from './LeadPageScene';
import { LevelChipScene } from './LevelChipScene';

export const TARGET_LOOK_SCENES = {
  'target-look-lead': () => <LeadPageScene />,
  'target-look-agent': () => <AgentPageScene />,
  'target-look-level': () => <LevelChipScene />,
} satisfies Readonly<Record<string, ComponentType>>;
