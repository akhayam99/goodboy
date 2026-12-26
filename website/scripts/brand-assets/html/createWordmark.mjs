import { MARK_SCALE, TILE_RADIUS_RATIO } from '../tileMetrics.mjs';
import { createMascot } from './createMascot.mjs';

export const createWordmark = ({ size, tileColor, mascotBase64 }) => {
  const mark = size * MARK_SCALE;
  return `
    <div class="wordmark" style="gap:${size * 0.29}px;font-size:${size * 0.66}px">
      <span class="tile" style="width:${size}px;height:${size}px;border-radius:${size * TILE_RADIUS_RATIO}px;background:${tileColor}">${createMascot({ className: 'mascot', mascotBase64, style: `width:${mark}px;height:${mark}px` })}</span>
      <span>Goodboy</span>
    </div>`;
};
