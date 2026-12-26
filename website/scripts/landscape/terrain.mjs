import { hash, layered, ridged, smooth } from './noise.mjs';

const CAMERA_HEIGHT = 2.35;
const FOCAL = 0.92;
const NEAREST = 0.9;
const FARTHEST = 78;
const FOREST_EDGE = 20;
const TREES_PER_UNIT = 26;

const heightAt = ({ x, z, octaves, peakX }) => {
  const far = smooth({ from: 3, to: 26, at: z });
  const hills = layered({ x: x * 0.16 + 4, y: z * 0.16 + 9, octaves: 4 });
  const crests = ridged({ x: x * 0.115 + 11, y: z * 0.115 + 2, octaves });
  const valley = Math.exp(-(x * x) / (14 + z * 2.2));
  const range = smooth({ from: 30, to: 52, at: z });
  let height = hills * 1.1 + crests * (1.2 + far * 4.6);
  height += smooth({ from: 8, to: 40, at: z }) * 1.1;
  height *= 1 - 0.46 * valley * (1 - smooth({ from: 24, to: 52, at: z }) * 0.85);
  height += range * Math.exp(-((x - peakX) ** 2) / 160) * 2.6;
  const near = 1 - smooth({ from: 0, to: 3.4, at: z });
  const ground = 0.5 + layered({ x: x * 0.5 + 2, y: z * 0.5, octaves: 4 }) * 0.7;
  return height * (1 - near) + (ground + Math.abs(x) * 0.16) * near;
};

const treeAt = ({ x, z, height }) => {
  if (z >= FOREST_EDGE) {
    return 0;
  }
  const patch = layered({ x: x * 1.7 + 40, y: z * 1.7, octaves: 3 });
  const line = 2.35 + patch * 0.9;
  const cover =
    smooth({ from: line + 0.35, to: line - 0.35, at: height }) *
    smooth({ from: 0.17, to: 0.3, at: patch });
  if (cover <= 0.01) {
    return 0;
  }
  const column = Math.floor(x * TREES_PER_UNIT);
  const row = Math.floor(z * TREES_PER_UNIT);
  let tallest = 0;
  for (let step = -1; step <= 1; step += 1) {
    const place = hash({ x: column + step + 911, y: row + 77 });
    const size = hash({ x: column + step + 55, y: row + 313 });
    const distance = Math.abs(x * TREES_PER_UNIT - (column + step + 0.2 + place * 0.6));
    const top = 0.05 + 0.085 * size - (distance / TREES_PER_UNIT) * 4.6 * (0.8 + 0.4 * place);
    tallest = Math.max(tallest, top);
  }
  return tallest * cover;
};

const octavesAt = ({ z }) => {
  if (z < 14) {
    return 9;
  }
  return z < 34 ? 8 : 7;
};

const strideAt = ({ z }) => {
  if (z < 3) {
    return 0.006;
  }
  return z * (z < 20 ? 0.0035 : 0.0045);
};

const normalAt = ({ x, z, octaves, peakX }) => {
  const reach = 0.012 + z * 0.004;
  const sample = ({ dx, dz }) => heightAt({ x: x + dx, z: z + dz, octaves, peakX });
  const nx = -(sample({ dx: reach, dz: 0 }) - sample({ dx: -reach, dz: 0 })) / (2 * reach);
  const nz = -(sample({ dx: 0, dz: reach }) - sample({ dx: 0, dz: -reach })) / (2 * reach);
  const length = Math.hypot(nx, 1, nz);
  return { nx: nx / length, ny: 1 / length, nz: nz / length };
};

export const acrossAt = ({ column, width, height, z }) =>
  (((column / width - 0.5) * width) / height / FOCAL) * z;

export const FOCAL_LENGTH = FOCAL;

export const surveyTerrain = ({ width, height, horizon, peakX }) => {
  const layer = () => new Float32Array(width * height);
  const map = {
    depth: layer(),
    altitude: layer(),
    nx: layer(),
    ny: layer(),
    nz: layer(),
    tree: layer(),
  };
  for (let column = 0; column < width; column += 1) {
    let top = height;
    let z = NEAREST;
    while (z < FARTHEST && top > 0) {
      const x = acrossAt({ column, width, height, z });
      const octaves = octavesAt({ z });
      const ground = heightAt({ x, z, octaves, peakX });
      const tree = treeAt({ x, z, height: ground });
      const altitude = ground + tree;
      const row = Math.round(height * horizon - ((altitude - CAMERA_HEIGHT) / z) * FOCAL * height);
      if (row < top) {
        const { nx, ny, nz } = normalAt({ x, z, octaves, peakX });
        const first = Math.max(0, row);
        for (let y = first; y < top; y += 1) {
          const pixel = y * width + column;
          map.depth[pixel] = z;
          map.altitude[pixel] = altitude;
          map.nx[pixel] = nx;
          map.ny[pixel] = ny;
          map.nz[pixel] = nz;
          map.tree[pixel] = tree > 0 ? 0.35 + tree * 7 : 0;
        }
        top = first;
      }
      z += strideAt({ z });
    }
  }
  return map;
};
