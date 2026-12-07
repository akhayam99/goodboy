import type { ComponentType } from 'react';
import { AgentPageScene } from './AgentPageScene';
import { FooterKitScene } from './FooterKitScene';
import { LeadPageScene } from './LeadPageScene';
import { LevelChipScene } from './LevelChipScene';
import { StartFormScene } from './StartFormScene';

export const TARGET_LOOK_SCENES = {
  'target-look-lead': () => <LeadPageScene />,
  'target-look-agent': () => <AgentPageScene />,
  'target-look-level': () => <LevelChipScene />,
  'target-look-footer': () => <FooterKitScene />,
  'target-look-start': () => <StartFormScene />,
} satisfies Readonly<Record<string, ComponentType>>;
