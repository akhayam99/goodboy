import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_CAPTURE_BYTES, bestQualityOf } from '../../scripts/lib/siteCaptureFiles.mjs';

const WEBSITE = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = join(WEBSITE, 'public/home');
const WIDTHS = JSON.parse(readFileSync(join(WEBSITE, 'src/lib/captureWidths.json'), 'utf8'));

describe('the capture files', () => {
  it('weigh 100 KB at most, like every image beside them', () => {
    const heavy = readdirSync(HOME)
      .map((file) => ({ file, bytes: statSync(join(HOME, file)).size }))
      .filter(({ bytes }) => bytes > MAX_CAPTURE_BYTES);
    assert.deepEqual(heavy, []);
  });

  it('are the widths the page asks for, with one WebP fallback each', () => {
    const expected = Object.entries(WIDTHS).flatMap(([name, widths]) => [
      `cap-${name}-${widths[0]}.webp`,
      ...widths.map((width) => `cap-${name}-${width}.avif`),
    ]);
    const present = readdirSync(HOME).filter((file) => file.startsWith('cap-'));
    assert.deepEqual(present.sort(), expected.sort());
  });
});

describe('bestQualityOf', () => {
  it('keeps the highest quality that fits', () => {
    const encode = ({ quality }) => Buffer.alloc(quality * 10);
    assert.equal(bestQualityOf({ encode, maxBytes: 645 }).quality, 64);
  });

  it('fails when nothing fits', () => {
    const encode = () => Buffer.alloc(10);
    assert.throws(() => bestQualityOf({ encode, maxBytes: 5 }), /fits 5 bytes/);
  });
});
