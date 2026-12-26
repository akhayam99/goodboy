import { resolve } from 'node:path';
import { WEBSITE_DIRECTORY } from '../paths.mjs';
import { slugFor } from './slugFor.mjs';

const FILES = {
  'og-image': 'og-image.jpg',
  Avatar: 'brand/avatar.png',
  'LinkedIn logo': 'brand/linkedin-logo.png',
  'X logo': 'brand/x-logo.png',
  'README logo': '../../docs/readme/readme-logo.png',
};

export const outputPathFor = (surface) =>
  resolve(WEBSITE_DIRECTORY, 'public', FILES[surface] ?? `brand/${slugFor(surface)}.jpg`);
