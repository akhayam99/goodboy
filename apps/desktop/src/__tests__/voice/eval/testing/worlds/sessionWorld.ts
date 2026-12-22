import { boardWorld } from './boardWorld';
import type { WorldBuilder } from './caseWorld';
import { controlWorld } from './controlWorld';
import { documentWorld } from './documentWorld';
import { findWorld } from './findWorld';
import { leadWorld } from './leadWorld';

const PARTS: ReadonlyArray<WorldBuilder> = [
  findWorld,
  leadWorld,
  documentWorld,
  controlWorld,
  boardWorld,
];

export const sessionWorld: WorldBuilder = (params) => {
  for (const part of PARTS) {
    const world = part(params);
    if (world !== null) {
      return world;
    }
  }
  return null;
};
