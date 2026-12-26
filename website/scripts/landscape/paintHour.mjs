import { hash, layered, smooth } from './noise.mjs';
import { acrossAt, FOCAL_LENGTH } from './terrain.mjs';

const CHANNELS = [0, 1, 2];
const STAR_CELL_PX = 2.8;
const STAR_RARITY = 0.9983;

const linearOf = (color) =>
  [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });

const byteOf = ({ channel, grain }) => {
  const value = Math.min(1, Math.max(0, channel));
  const encoded = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, (encoded + grain) * 255));
};

const blend = ({ from, to, share }) =>
  CHANNELS.map((channel) => from[channel] + (to[channel] - from[channel]) * share);

const lit = ({ color, light, amounts }) =>
  CHANNELS.map((channel) => color[channel] + light[channel] * amounts[channel]);

const paletteOf = ({ hour }) => {
  const { sun } = hour;
  const length = Math.hypot(sun.x, sun.y, sun.z);
  return {
    sky: hour.sky.map(linearOf),
    sun: linearOf(sun.color),
    shade: linearOf(hour.shade.color),
    near: linearOf(hour.haze.near),
    far: linearOf(hour.haze.far),
    rock: linearOf(hour.ground.rock),
    tree: linearOf(hour.ground.tree),
    snow: linearOf(hour.ground.snow),
    toSun: { x: sun.x / length, y: sun.y / length, z: sun.z / length },
  };
};

const starAt = ({ column, row, rise }) => {
  const x = column / STAR_CELL_PX;
  const y = row / STAR_CELL_PX;
  const chance = hash({ x: Math.floor(x) + 9, y: Math.floor(y) + 401 });
  if (chance <= STAR_RARITY) {
    return 0;
  }
  const strength = ((chance - STAR_RARITY) / (1 - STAR_RARITY)) * 0.55 * (1 - rise * 0.8);
  const distance = (x - Math.floor(x) - 0.5) ** 2 + (y - Math.floor(y) - 0.5) ** 2;
  return Math.exp(-distance * 9) * strength;
};

const skyAt = ({ hour, palette, base, glow, column, row, width, height, rise }) => {
  const clear = lit({ color: base, light: palette.sun, amounts: [glow, glow * 0.85, glow * 0.7] });
  const cloud = layered({ x: (column / width) * 5.5 + 31, y: (row / height) * 21 + 3, octaves: 5 });
  const band =
    smooth({ from: 0.05, to: 0.35, at: rise }) * smooth({ from: 1.05, to: 0.6, at: rise });
  const cloudColor = lit({
    color: blend({ from: base, to: palette.sky[3], share: 0.55 }),
    light: palette.sun,
    amounts: [glow * 0.6, glow * 0.5, glow * 0.4],
  });
  const share = smooth({ from: 0.5, to: 0.74, at: cloud }) * band * 0.34;
  const color = blend({ from: clear, to: cloudColor, share });
  if (!hour.hasStars || rise >= 0.95) {
    return color;
  }
  const star = starAt({ column, row, rise });
  return color.map((channel) => channel + star);
};

const groundAt = ({ hour, palette, glow, map, pixel, column, width, height }) => {
  const z = map.depth[pixel];
  const altitude = map.altitude[pixel];
  const facing = { x: map.nx[pixel], y: map.ny[pixel], z: map.nz[pixel] };
  const tree = map.tree[pixel];
  const { toSun } = palette;
  let direct = Math.max(0, facing.x * toSun.x + facing.y * toSun.y + facing.z * toSun.z);
  if (toSun.z > 0) {
    direct = direct * 0.8 + Math.max(0, 1 - Math.abs(facing.z)) ** 2 * 0.12;
  }
  const drift = layered({ x: altitude * 2 + column * 0.0007 * z, y: z * 1.3, octaves: 3 });
  const snow =
    smooth({ from: 3, to: 4.1, at: altitude + drift * 1.1 - 0.55 }) *
    smooth({ from: 0.42, to: 0.74, at: facing.y });
  const grass = 0.72 * smooth({ from: 3.1, to: 1.9, at: altitude });
  const bare = blend({
    from: blend({ from: palette.rock, to: palette.tree, share: grass }),
    to: palette.snow,
    share: snow,
  });
  const isForest = tree > 0;
  const surface = isForest ? palette.tree.map((channel) => channel * (0.55 + tree * 0.75)) : bare;
  const sunlight = direct * (isForest ? 0.55 : 1) * hour.sun.strength * 1.25;
  const skylight = (facing.y * 0.5 + 0.5) * hour.shade.strength * 1.5;
  const color = CHANNELS.map(
    (channel) =>
      surface[channel] * (palette.sun[channel] * sunlight + palette.shade[channel] * skylight),
  );
  const low = Math.exp(-Math.max(0, altitude - 0.55) * 1.5);
  const x = acrossAt({ column, width, height, z });
  const wisp = smooth({
    from: 0.42,
    to: 0.72,
    at: layered({ x: x * 0.32 + 19, y: z * 0.32 + 7, octaves: 4 }),
  });
  const { density, mist } = hour.haze;
  const air = Math.max(0, z - 2.2) * density * (0.72 + low * 3.2 * mist);
  const fog = low * mist * (0.35 + wisp * 1.5) * smooth({ from: 3.2, to: 11, at: z });
  const distant = blend({
    from: palette.near,
    to: palette.far,
    share: smooth({ from: 6, to: 50, at: z }),
  });
  const warm = glow * 0.75;
  return blend({
    from: color,
    to: lit({ color: distant, light: palette.sun, amounts: [warm, warm * 0.8, warm * 0.65] }),
    share: 1 - Math.exp(-(air + fog)),
  });
};

export const paintHour = ({ hour, map, width, height, horizon }) => {
  const palette = paletteOf({ hour });
  const { toSun } = palette;
  const sunColumn = 0.5 + ((toSun.x / toSun.z) * FOCAL_LENGTH * height) / width;
  const sunRow = horizon - (toSun.y / toSun.z) * FOCAL_LENGTH;
  const pixels = Buffer.alloc(width * height * 3);
  for (let row = 0; row < height; row += 1) {
    const rise = row / height / horizon;
    const step = Math.min(1, rise) * 3;
    const band = Math.min(2, Math.floor(step));
    const within = step - band;
    const base = blend({
      from: palette.sky[band],
      to: palette.sky[band + 1],
      share: smooth({ from: 0, to: 1, at: within }) * 0.5 + within * 0.5,
    });
    for (let column = 0; column < width; column += 1) {
      const pixel = row * width + column;
      const away =
        toSun.z > 0
          ? Math.hypot(
              ((column / width - sunColumn) * width) / height,
              (row / height - sunRow) * 1.5,
            )
          : 9;
      const glow = hour.sun.glow * (Math.exp(-away * 3.2) * 0.55 + Math.exp(-away * 11) * 0.5);
      const color =
        map.depth[pixel] === 0
          ? skyAt({ hour, palette, base, glow, column, row, width, height, rise })
          : groundAt({ hour, palette, glow, map, pixel, column, width, height });
      const grain = ((hash({ x: column + 3, y: row + 17 }) - 0.5) / 255) * 1.4;
      CHANNELS.forEach((channel) => {
        pixels[pixel * 3 + channel] = byteOf({ channel: color[channel], grain });
      });
    }
  }
  return pixels;
};
