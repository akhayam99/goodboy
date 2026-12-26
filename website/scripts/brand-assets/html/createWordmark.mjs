import { MARK_SCALE, TILE_RADIUS_RATIO } from '../tileMetrics.mjs';
import { createMascot } from './createMascot.mjs';

export const createWordmark = ({ size, tileColor, mascotBase64 }) => {
  const mark = size * MARK_SCALE;
  const glass = [
    `background:linear-gradient(rgb(255 240 225 / 0.26), rgb(11 11 13 / 0.3) 34%, ${tileColor} 66%)`,
    `backdrop-filter:blur(${size * 0.12}px) saturate(1.7)`,
    `box-shadow:inset 0 ${size * 0.02}px ${size * 0.02}px rgb(255 255 255 / 0.6), inset 0 0 0 ${size * 0.012}px rgb(255 255 255 / 0.16)`,
  ].join(';');
  return `
    <div class="wordmark" style="gap:${size * 0.29}px;font-size:${size * 0.66}px">
      <span class="tile" style="width:${size}px;height:${size}px;border-radius:${size * TILE_RADIUS_RATIO}px;${glass}">${createMascot({ className: 'mascot', mascotBase64, style: `width:${mark}px;height:${mark}px` })}</span>
      <span>Goodboy</span>
    </div>`;
};
