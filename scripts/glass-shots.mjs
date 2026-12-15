import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_SHOT_URL } from './lib/figures.mjs';
import { BACKDROP_HEIGHT, BACKDROP_WIDTH, TINTS, backdropHtml } from './lib/glassBackdrops.mjs';
import { capturePass, renderPage } from './lib/glassCapture.mjs';
import { canvasOf, composeHtml } from './lib/glassCompose.mjs';
import { clickRowStarting, scrollToText, scrollToTop } from './lib/glassSteps.mjs';

const ROOT_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const README_DIRECTORY = resolve(ROOT_DIRECTORY, 'docs/readme');
const SITE_DIRECTORY = resolve(ROOT_DIRECTORY, 'website/public/home');
const SCALE = 3;
const SETTLE_MS = 8000;
const WEBP_QUALITY = 93;
const DEFAULT_WINDOW = { width: 1512, height: 990 };
const BACKDROPS = ['site', 'readme'];

const SHOTS = [
  {
    name: 'hero',
    scene: 'hero-desk',
    window: { width: 1640, height: 1040 },
    site: 'hero',
    readme: 'readme-hero-dark.webp',
  },
  {
    name: 'workspace',
    scene: 'settings-projects-rows',
    after: clickRowStarting({ text: 'ledger-core' }),
    site: 'workspace',
    readme: 'readme-workspace-dark.webp',
  },
  {
    name: 'team',
    scene: 'hero-chat',
    site: 'team',
    readme: 'readme-team-dark.webp',
  },
  {
    name: 'weight',
    scene: 'settings-providers',
    after: scrollToText({ text: 'Models by weight' }),
    site: 'weight',
    readme: 'readme-weight-dark.webp',
  },
  {
    name: 'report',
    scene: 'artifact-report',
    after: scrollToTop(),
    site: 'report',
    readme: 'readme-report-dark.webp',
  },
  {
    name: 'review',
    scene: 'resolve-queue-shell',
    site: 'review',
    readme: 'readme-review-dark.webp',
  },
  {
    name: 'calendar',
    scene: 'calendar-meeting-report',
    site: 'calendar',
    readme: 'readme-meetings-dark.webp',
  },
];

const argOf = ({ flag }) => {
  const index = process.argv.indexOf(flag);
  return index === -1 ? undefined : process.argv[index + 1];
};

const base = argOf({ flag: '--base' }) ?? process.env.GOODBOY_SHOT_URL ?? DEFAULT_SHOT_URL;
const keepDirectory = argOf({ flag: '--keep' });
const flagValues = new Set(['--base', '--keep'].map((flag) => argOf({ flag })));
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--') && !flagValues.has(arg));
const shots = requested.length === 0 ? SHOTS : SHOTS.filter((shot) => requested.includes(shot.name));

if (shots.length === 0) {
  throw new Error(`no shot named ${requested.join(', ')}; names: ${SHOTS.map((shot) => shot.name).join(', ')}`);
}

const webp = ({ input, output, width }) => {
  const resize = width === undefined ? [] : ['-resize', String(width), '0'];
  execFileSync('cwebp', [
    '-quiet',
    '-q',
    String(WEBP_QUALITY),
    '-m',
    '6',
    '-sharp_yuv',
    ...resize,
    input,
    '-o',
    output,
  ]);
};

const renderWalls = async ({ workDirectory }) => {
  const walls = {};
  for (const kind of BACKDROPS) {
    const page = join(workDirectory, `wall-${kind}.html`);
    const png = join(workDirectory, `wall-${kind}.png`);
    writeFileSync(page, backdropHtml({ kind }));
    await renderPage({
      url: pathToFileURL(page).href,
      width: BACKDROP_WIDTH,
      height: BACKDROP_HEIGHT,
      scale: 1,
      settleMs: 1500,
      output: png,
    });
    walls[kind] = png;
  }
  return walls;
};

const compose = async ({ workDirectory, kind, wall, shotPng, window, name }) => {
  const canvas = canvasOf({ window });
  const page = join(workDirectory, `compose-${name}-${kind}.html`);
  const output = join(workDirectory, `${name}-${kind}.png`);
  writeFileSync(
    page,
    composeHtml({
      canvas,
      window,
      wall: pathToFileURL(wall).href,
      tint: TINTS[kind],
      shot: pathToFileURL(shotPng).href,
    }),
  );
  await renderPage({
    url: pathToFileURL(page).href,
    width: canvas.width,
    height: canvas.height,
    scale: SCALE,
    settleMs: 2500,
    output,
  });
  return { output, width: canvas.width * SCALE, height: canvas.height * SCALE };
};

const sizeOf = ({ path }) => `${Math.round(statSync(path).size / 1024)} KB`;

const workDirectory = mkdtempSync(join(tmpdir(), 'glass-shots-png-'));
try {
  const walls = await renderWalls({ workDirectory });
  mkdirSync(SITE_DIRECTORY, { recursive: true });
  for (const shot of shots) {
    const window = shot.window ?? DEFAULT_WINDOW;
    const shotPng = join(workDirectory, `${shot.name}-pass1.png`);
    await capturePass({
      base,
      scene: shot.scene,
      width: window.width,
      height: window.height,
      scale: SCALE,
      settleMs: SETTLE_MS,
      after: shot.after,
      output: shotPng,
    });
    if (keepDirectory !== undefined) {
      mkdirSync(keepDirectory, { recursive: true });
      writeFileSync(join(keepDirectory, `${shot.name}-pass1.png`), readFileSync(shotPng));
    }
    for (const kind of BACKDROPS) {
      const composed = await compose({
        workDirectory,
        kind,
        wall: walls[kind],
        shotPng,
        window,
        name: shot.name,
      });
      if (keepDirectory !== undefined) {
        mkdirSync(keepDirectory, { recursive: true });
        writeFileSync(join(keepDirectory, `${shot.name}-${kind}.png`), readFileSync(composed.output));
      }
      if (kind === 'readme') {
        const path = join(README_DIRECTORY, shot.readme);
        webp({ input: composed.output, output: path });
        console.log(`wrote ${path} ${composed.width}x${composed.height} ${sizeOf({ path })}`);
        continue;
      }
      for (const width of [composed.width / 2, composed.width]) {
        const path = join(SITE_DIRECTORY, `cap-${shot.site}-${width}.webp`);
        webp({ input: composed.output, output: path, width: width === composed.width ? undefined : width });
        console.log(`wrote ${path} ${width}x${(composed.height * width) / composed.width} ${sizeOf({ path })}`);
      }
    }
  }
} finally {
  rmSync(workDirectory, { recursive: true, force: true });
}
