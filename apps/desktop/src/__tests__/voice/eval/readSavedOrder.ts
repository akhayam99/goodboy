import { readFileSync } from 'node:fs';
import type { SavedOrder } from './savedOrder';

type Params = {
  readonly path: string;
};

export const readSavedOrder = ({ path }: Params): SavedOrder =>
  JSON.parse(readFileSync(path, 'utf8'));
