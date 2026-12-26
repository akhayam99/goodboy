import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../chrome.mjs';
import { outputPathFor } from './outputPathFor.mjs';
import { slugFor } from './slugFor.mjs';

export const renderFormat = ({ format, html }) => {
  const outputPath = outputPathFor(format.surface);
  const temporaryBase = resolve(
    tmpdir(),
    `goodboy-brand-${slugFor(format.surface)}-${process.pid}`,
  );
  const temporaryPath = `${temporaryBase}.html`;
  const picturePath = `${temporaryBase}.png`;
  mkdirSync(dirname(outputPath), { recursive: true });
  try {
    writeFileSync(temporaryPath, html);
    execFileSync(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--allow-file-access-from-files',
      '--hide-scrollbars',
      `--force-device-scale-factor=${format.scale}`,
      `--window-size=${format.width},${format.height}`,
      `--screenshot=${picturePath}`,
      pathToFileURL(temporaryPath).href,
    ]);
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-i', picturePath],
      ...['-q:v', '2', '-pix_fmt', outputPath.endsWith('.jpg') ? 'yuvj444p' : 'rgb24'],
      outputPath,
    ]);
    console.log('rendered', outputPath);
  } finally {
    [temporaryPath, picturePath].filter(existsSync).forEach((path) => unlinkSync(path));
  }
};
