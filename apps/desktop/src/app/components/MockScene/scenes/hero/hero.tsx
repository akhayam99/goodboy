import type { ComponentType } from 'react';
import { HeroBrowserScene } from './HeroBrowserScene';
import { HeroScene } from './HeroScene';

export const HERO_SCENES: Readonly<Record<string, ComponentType>> = {
  'hero-diff': HeroScene,
  'hero-browser-pick': HeroBrowserScene,
};
