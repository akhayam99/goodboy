import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WIDTHS_PATH = resolve(HERE, '../../website/src/lib/captureWidths.json');
const LOWEST_QUALITY = 30;
const HIGHEST_QUALITY = 90;

export const MAX_CAPTURE_BYTES = 100_000;

export const bestQualityOf = ({ encode, maxBytes = MAX_CAPTURE_BYTES }) => {
  let low = LOWEST_QUALITY;
  let high = HIGHEST_QUALITY;
  let best = null;
  while (low <= high) {
    const quality = Math.floor((low + high) / 2);
    const bytes = encode({ quality });
    if (bytes.length <= maxBytes) {
      best = { quality, bytes };
      low = quality + 1;
      continue;
    }
    high = quality - 1;
  }
  if (best === null) {
    throw new Error(`no quality from ${LOWEST_QUALITY} up fits ${maxBytes} bytes`);
  }
  return best;
};

const resizePng = ({ input, output, width }) => {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    input,
    '-vf',
    `scale=${width}:-1:flags=lanczos+accurate_rnd+full_chroma_int`,
    '-pix_fmt',
    'rgb24',
    output,
  ]);
};

const avifBytes = ({ input, output, quality }) => {
  execFileSync(
    'avifenc',
    ['-s', '2', '-j', '4', '-y', '444', '-d', '10', '-q', String(quality), '-a', 'tune=iq', input, output],
    { stdio: 'ignore' },
  );
  return readFileSync(output);
};

const webpBytes = ({ input, output, quality }) => {
  execFileSync('cwebp', ['-quiet', '-q', String(quality), '-m', '6', '-sharp_yuv', input, '-o', output]);
  return readFileSync(output);
};

export const writeSiteCapture = ({ input, name, directory }) => {
  const widths = JSON.parse(readFileSync(WIDTHS_PATH, 'utf8'))[name];
  if (widths === undefined) {
    throw new Error(`no widths for the capture ${name} in website/src/lib/captureWidths.json`);
  }
  const workDirectory = mkdtempSync(join(tmpdir(), 'site-capture-'));
  try {
    const files = [
      { width: widths[0], extension: 'webp', bytesOf: webpBytes },
      ...widths.map((width) => ({ width, extension: 'avif', bytesOf: avifBytes })),
    ];
    return files.map(({ width, extension, bytesOf }) => {
      const png = join(workDirectory, `${width}.png`);
      resizePng({ input, output: png, width });
      const trial = join(workDirectory, `${width}.${extension}`);
      const { quality, bytes } = bestQualityOf({
        encode: ({ quality }) => bytesOf({ input: png, output: trial, quality }),
      });
      const path = join(directory, `cap-${name}-${width}.${extension}`);
      writeFileSync(path, bytes);
      return { path, quality, size: statSync(path).size };
    });
  } finally {
    rmSync(workDirectory, { recursive: true, force: true });
  }
};
