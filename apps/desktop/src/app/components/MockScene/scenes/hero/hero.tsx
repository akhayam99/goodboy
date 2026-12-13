import type { ComponentType } from 'react';
import { HeroDeskScene } from './HeroDeskScene';
import { HeroScene } from './HeroScene';

export const HERO_SCENES: Readonly<Record<string, ComponentType>> = {
  'hero-chat': HeroScene,
  'hero-desk': HeroDeskScene,
};
