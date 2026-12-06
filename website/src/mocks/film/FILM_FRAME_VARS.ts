import { FILM_FRAMES } from './FILM_FRAMES';
import type { FilmFrame } from './FilmFrame';
import type { FilmLayout } from './FilmLayout';
import type { FilmVars } from './FilmVars';

const KEYS = ['l', 't', 'r', 'b', 'h'] as const;
const LAYOUTS: readonly FilmLayout[] = ['wide', 'tall'];

type ChainParams = {
  readonly frames: readonly FilmFrame[];
  readonly index: number;
};

const chain = ({ frames, index }: ChainParams) => {
  const [first] = frames;
  const steps = frames
    .slice(1)
    .map((frame, step) => {
      const delta = Math.round((frame[index] - frames[step][index]) * 10) / 10;
      return delta === 0 ? '' : ` + ${delta} * var(--hold${step + 1})`;
    })
    .join('');
  return `calc(${first[index]}${steps})`;
};

export const FILM_FRAME_VARS: FilmVars = Object.fromEntries(
  LAYOUTS.flatMap((layout) =>
    KEYS.map((key, index) => [
      `--f${layout[0]}${key}`,
      chain({ frames: FILM_FRAMES[layout], index }),
    ]),
  ),
);
