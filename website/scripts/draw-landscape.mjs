import { execFileSync } from 'node:child_process';
import { HOURS } from './landscape/HOURS.mjs';
import { paintHour } from './landscape/paintHour.mjs';
import { surveyTerrain } from './landscape/terrain.mjs';

const OVERSAMPLE = 1.34;
const DEFAULT_HORIZON = 0.44;
const WIDE_PEAK_X = -9;
const TALL_PEAK_X = -3;

const [name, widthText, heightText, hoursText, horizonText] = process.argv.slice(2);
if (hoursText === undefined) {
  throw new Error('Usage: draw-landscape.mjs <name> <width> <height> <hour,hour> [horizon]');
}

const outputWidth = Number(widthText);
const outputHeight = Number(heightText);
const horizon = horizonText === undefined ? DEFAULT_HORIZON : Number(horizonText);
const width = Math.round(outputWidth * OVERSAMPLE);
const height = Math.round(outputHeight * OVERSAMPLE);
const peakX = outputWidth < outputHeight ? TALL_PEAK_X : WIDE_PEAK_X;
const map = surveyTerrain({ width, height, horizon, peakX });

for (const id of hoursText.split(',')) {
  const hour = HOURS[id];
  if (hour === undefined) {
    throw new Error(`No hour ${id}, use one of ${Object.keys(HOURS).join(', ')}`);
  }
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      `${width}x${height}`,
      '-i',
      '-',
      '-vf',
      `scale=${outputWidth}:${outputHeight}:flags=lanczos`,
      `${name}-${id}.png`,
    ],
    { input: paintHour({ hour, map, width, height, horizon }) },
  );
}
