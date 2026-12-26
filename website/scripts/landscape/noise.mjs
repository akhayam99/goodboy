const TABLE_SIZE = 65536;
const TABLE_MASK = TABLE_SIZE - 1;
const LEHMER = 48271;
const MODULUS = 2147483647;
const TERRAIN_SEED = 21 * 7919 + 1;

const table = new Uint16Array(TABLE_SIZE);
let state = TERRAIN_SEED;
for (let index = 0; index < TABLE_SIZE; index += 1) {
  state = (state * LEHMER) % MODULUS;
  table[index] = state & TABLE_MASK;
}

const turn = ({ x, y }) => ({ x: x * 1.62 - y * 1.18, y: x * 1.18 + y * 1.62 });

const fade = ({ t }) => t * t * t * (t * (t * 6 - 15) + 10);

export const smooth = ({ from, to, at }) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export const hash = ({ x, y }) => table[(table[x & TABLE_MASK] + y) & TABLE_MASK] / TABLE_MASK;

const value = ({ x, y }) => {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = fade({ t: x - column });
  const v = fade({ t: y - row });
  const a = hash({ x: column, y: row });
  const b = hash({ x: column + 1, y: row });
  const c = hash({ x: column, y: row + 1 });
  const d = hash({ x: column + 1, y: row + 1 });
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

export const layered = ({ x, y, octaves }) => {
  let point = { x, y };
  let weight = 0.5;
  let sum = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += value({ x: point.x + octave * 5.3, y: point.y + octave * 9.1 }) * weight;
    weight *= 0.5;
    point = turn(point);
  }
  return sum;
};

export const ridged = ({ x, y, octaves }) => {
  let point = { x, y };
  let weight = 0.5;
  let previous = 1;
  let sum = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    const raw = value({ x: point.x + octave * 13.1, y: point.y + octave * 7.7 });
    const crest = (1 - Math.abs(raw * 2 - 1)) ** 2;
    sum += crest * weight * previous;
    previous = Math.min(1, crest * 1.6);
    weight *= 0.5;
    point = turn(point);
  }
  return sum;
};
