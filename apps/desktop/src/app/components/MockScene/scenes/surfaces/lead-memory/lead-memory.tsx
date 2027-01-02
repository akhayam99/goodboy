import type { ComponentType } from 'react';
import { LeadMemoryScene } from './LeadMemoryScene';

export const LEAD_MEMORY_SCENES = {
  'lead-memory-moved': () => <LeadMemoryScene isDrawerOpen={false} />,
  'lead-memory-notes': () => <LeadMemoryScene isDrawerOpen />,
} satisfies Readonly<Record<string, ComponentType>>;
