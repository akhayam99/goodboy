import { existsSync, readFileSync } from 'fs';
import { plantedPathOf } from './plantedPathOf';

type Params = {
  readonly path: string;
};

const texts = new Map<string, string>();

export const sourceText = ({ path }: Params): string => {
  const known = texts.get(path);
  if (known !== undefined) {
    return known;
  }
  const planted = plantedPathOf({ path });
  const text = readFileSync(planted === null || existsSync(path) ? path : planted, 'utf8');
  texts.set(path, text);
  return text;
};
