import { FILM_FRAMES } from './FILM_FRAMES';
import { FILM_HOLDS } from './FILM_HOLDS';
import { FILM_TOTAL_UNITS } from './FILM_TOTAL_UNITS';
import { FILM_UNITS } from './FILM_UNITS';
import type { FilmPoint } from './FilmPoint';
import type { FilmSpan } from './FilmSpan';

const REST_UNITS = 0.5;
const HOLD_PREFIX = 'hold';

type NameParams = {
  readonly name: string;
};

type Walk = {
  readonly cursor: number;
  readonly scroll: number;
  readonly points: readonly FilmPoint[];
};

type RestParams = {
  readonly walk: Walk;
  readonly until: number;
};

const isStillHold = ({ name }: NameParams) => {
  if (!name.startsWith(HOLD_PREFIX)) {
    return false;
  }
  const index = Number(name.slice(HOLD_PREFIX.length));
  return Object.values(FILM_FRAMES).every((frames) => {
    const before = frames[index - 1];
    const after = frames[index];
    return (
      before !== undefined &&
      after !== undefined &&
      before.every((value, key) => value === after[key])
    );
  });
};

const spans: readonly FilmSpan[] = Object.entries(FILM_UNITS)
  .filter(([name]) => !isStillHold({ name }))
  .map(([, span]) => span)
  .sort((a, b) => a[0] - b[0]);

const active = spans.reduce<readonly FilmSpan[]>((merged, [start, end]) => {
  const last = merged.at(-1);
  if (last === undefined || start > last[1]) {
    return [...merged, [start, end]];
  }
  return [...merged.slice(0, -1), [last[0], Math.max(last[1], end)]];
}, []);

const rest = ({ walk, until }: RestParams): Walk => {
  const { cursor, scroll, points } = walk;
  if (until <= cursor) {
    return walk;
  }
  const isOpener = cursor < FILM_HOLDS[0];
  const length = isOpener ? until - cursor : Math.min(until - cursor, REST_UNITS);
  const next = scroll + length;
  return { cursor: until, scroll: next, points: [...points, [next, until]] };
};

const walked = active.reduce<Walk>(
  (walk, [start, end]) => {
    const rested = rest({ walk, until: start });
    const scroll = rested.scroll + (end - rested.cursor);
    return { cursor: end, scroll, points: [...rested.points, [scroll, end]] };
  },
  { cursor: 0, scroll: 0, points: [[0, 0]] },
);

export const FILM_CURVE: readonly FilmPoint[] = rest({
  walk: walked,
  until: FILM_TOTAL_UNITS,
}).points;
