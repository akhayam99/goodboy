import type { ComponentType } from 'react';
import { LeadBreakerScene } from './LeadBreakerScene';

export const U5B_LEAD_BREAKER_SCENES = {
  'u5b-lead-breaker': () => <LeadBreakerScene theme="dark" />,
  'u5b-lead-breaker-light': () => <LeadBreakerScene theme="light" />,
} satisfies Readonly<Record<string, ComponentType>>;
