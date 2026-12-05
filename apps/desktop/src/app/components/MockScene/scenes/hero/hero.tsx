import type { ComponentType } from 'react';
import { HeroLiveScene } from './HeroLiveScene';
import { HeroScene } from './HeroScene';

export const HERO_SCENES: Readonly<Record<string, ComponentType>> = {
  'hero-diff': HeroScene,
  'hero-agents-live': HeroLiveScene,
};
