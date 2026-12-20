import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_SHOT_URL } from './lib/figures.mjs';
import { BACKDROP_HEIGHT, BACKDROP_WIDTH, TINTS, backdropHtml } from './lib/glassBackdrops.mjs';
import { capturePass, renderPage } from './lib/glassCapture.mjs';
import { canvasOf, composeHtml } from './lib/glassCompose.mjs';
import { hideComposer, hideFloating, hideSettingsChrome, inOrder, pinBelowTop, scrollToText, scrollToTop, selectorRegion, sheetRegion } from './lib/glassSteps.mjs';

const ROOT_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const README_PATH = 'docs/readme';
const SITE_PATH = 'website/public/home';
const SCALE = 3;
const SETTLE_MS = 8000;
const WEBP_QUALITY = 93;
const DEFAULT_WINDOW = { width: 1512, height: 990 };
const BACKDROPS = ['site', 'readme'];

const SHOTS = [
  {
    name: 'hero',
    scene: 'hero-desk-glass',
    window: { width: 1640, height: 1120 },
    site: 'hero',
    readme: 'readme-hero-dark.webp',
  },
  {
    name: 'workspace',
    scene: 'hero-desk',
    window: { width: 1500, height: 900 },
    scale: 4,
    after: pinBelowTop({ selector: 'section[aria-label="Projects"]', topPx: 157 }),
    region: sheetRegion({ indexes: [0] }),
    site: 'workspace',
    readme: 'readme-workspace-dark.webp',
  },
  {
    name: 'overview',
    scene: 'workspace-overview',
    window: { width: 1440, height: 940 },
    scale: 4,
    region: sheetRegion({ indexes: [0] }),
    readme: 'readme-workspace-overview-dark.webp',
  },
  {
    name: 'team',
    scene: 'hero-chat',
    window: { width: 1500, height: 760 },
    scale: 4,
    after: inOrder({
      steps: [hideFloating({ selector: 'section[aria-label="Next step"]' }), hideComposer(), scrollToTop()],
    }),
    region: sheetRegion({ indexes: [1] }),
    site: 'team',
    readme: 'readme-team-dark.webp',
  },
  {
    name: 'weight',
    scene: 'settings-providers',
    window: { width: 1500, height: 990 },
    after: inOrder({ steps: [hideSettingsChrome(), scrollToText({ text: 'Models by weight' })] }),
    region: sheetRegion({ indexes: [0] }),
    site: 'weight',
    readme: 'readme-weight-dark.webp',
  },
  {
    name: 'report',
    scene: 'artifact-report',
    window: { width: 820, height: 820 },
    scale: 4,
    after: scrollToTop(),
    region: sheetRegion({ indexes: [0] }),
    site: 'report',
    readme: 'readme-report-dark.webp',
  },
  {
    name: 'review',
    scene: 'resolve-item',
    window: { width: 1100, height: 760 },
    scale: 4,
    region: selectorRegion({ selector: 'aside[aria-label="Comment drawer"]' }),
    site: 'review',
    readme: 'readme-review-dark.webp',
  },
  {
    name: 'calendar',
    scene: 'calendar-meeting-report',
    window: { width: 1500, height: 930 },
    region: sheetRegion({ indexes: [1, 2] }),
    site: 'calendar',
    readme: 'readme-meetings-dark.webp',
  },
  {
    name: 'desk',
    scene: 'hero-desk',
    window: { width: 1500, height: 900 },
    region: sheetRegion({ indexes: [0, 1, 2, 3] }),
    site: 'desk',
  },
  {
    name: 'board',
    scene: 'board-shell',
    window: { width: 1500, height: 780 },
    region: sheetRegion({ indexes: [0, 1, 2, 3] }),
    site: 'board',
  },
  {
    name: 'files',
    scene: 'branch-files',
    window: { width: 1500, height: 900 },
    region: sheetRegion({ indexes: [0, 1, 2, 3] }),
    site: 'files',
  },
  {
    name: 'context',
    scene: 'context-drawer',
    window: { width: 1500, height: 900 },
    region: sheetRegion({ indexes: [0, 1, 2, 3] }),
    site: 'context',
  },
  {
    name: 'spend',
    scene: 'u26s-impact-spend',
    window: { width: 1500, height: 900 },
    region: sheetRegion({ indexes: [0, 1, 2, 3] }),
    site: 'spend',
  },
  {
    name: 'workflows',
    scene: 'frame-studio-workflows',
    window: { width: 1500, height: 420 },
    region: sheetRegion({ indexes: [0, 1, 2, 3] }),
    site: 'workflows',
  },
  {
    name: 'agents',
    scene: 'agents-trace-10-running-dark',
    window: { width: 1100, height: 900 },
    scale: 4,
    after: inOrder({
      steps: [
        hideFloating({ selector: 'section[aria-label="Next step"]' }),
        hideComposer(),
        pinBelowTop({ selector: '[data-auto-trace]', topPx: 92 }),
      ],
    }),
    region: selectorRegion({ selector: '[data-auto-trace]' }),
    site: 'agents',
  },
];

const argOf = ({ flag }) => {
  const index = process.argv.indexOf(flag);
  return index === -1 ? undefined : process.argv[index + 1];
};

const USAGE = `usage: node scripts/glass-shots.mjs [shot names] [--base <url>] [--keep <folder>] [--out-dir <folder>] [--frozen-at 2026-12-15T14:03:00]
  --out-dir writes docs/readme and website/public/home under <folder> instead of the repository
  --frozen-at pins the page clock`;

if (process.argv.includes('--help')) {
  console.log(USAGE);
  process.exit(0);
}

const base = argOf({ flag: '--base' }) ?? process.env.GOODBOY_SHOT_URL ?? DEFAULT_SHOT_URL;
const keepDirectory = argOf({ flag: '--keep' });
const outDirectory = argOf({ flag: '--out-dir' });
const frozenAtValue = argOf({ flag: '--frozen-at' });
const frozenAt = frozenAtValue === undefined ? null : Date.parse(frozenAtValue);
const OUTPUT_ROOT = outDirectory === undefined ? ROOT_DIRECTORY : resolve(outDirectory);
const README_DIRECTORY = resolve(OUTPUT_ROOT, README_PATH);
const SITE_DIRECTORY = resolve(OUTPUT_ROOT, SITE_PATH);
const flagValues = new Set(['--base', '--keep', '--out-dir', '--frozen-at'].map((flag) => argOf({ flag })));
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

const compose = async ({ workDirectory, kind, wall, shotPng, window, rect, name, scale }) => {
  const frame = rect === null ? window : { width: rect.width, height: rect.height };
  const crop = rect === null ? undefined : { x: rect.x, y: rect.y, full: window };
  const canvas = canvasOf({ window: frame });
  const page = join(workDirectory, `compose-${name}-${kind}.html`);
  const output = join(workDirectory, `${name}-${kind}.png`);
  writeFileSync(
    page,
    composeHtml({
      canvas,
      window: frame,
      crop,
      wall: pathToFileURL(wall).href,
      tint: TINTS[kind],
      shot: pathToFileURL(shotPng).href,
    }),
  );
  await renderPage({
    url: pathToFileURL(page).href,
    width: canvas.width,
    height: canvas.height,
    scale,
    settleMs: 2500,
    output,
  });
  return { output, width: canvas.width * scale, height: canvas.height * scale };
};

const sizeOf = ({ path }) => `${Math.round(statSync(path).size / 1024)} KB`;

const workDirectory = mkdtempSync(join(tmpdir(), 'glass-shots-png-'));
try {
  const walls = await renderWalls({ workDirectory });
  mkdirSync(SITE_DIRECTORY, { recursive: true });
  mkdirSync(README_DIRECTORY, { recursive: true });
  for (const shot of shots) {
    const window = shot.window ?? DEFAULT_WINDOW;
    const shotPng = join(workDirectory, `${shot.name}-pass1.png`);
    const rect = await capturePass({
      base,
      scene: shot.scene,
      width: window.width,
      height: window.height,
      scale: shot.scale ?? SCALE,
      settleMs: SETTLE_MS,
      after: shot.after,
      region: shot.region,
      output: shotPng,
      frozenAt,
    });
    if (keepDirectory !== undefined) {
      mkdirSync(keepDirectory, { recursive: true });
      writeFileSync(join(keepDirectory, `${shot.name}-pass1.png`), readFileSync(shotPng));
    }
    for (const kind of BACKDROPS.filter((backdrop) => backdrop === 'site' || shot.readme !== undefined)) {
      const composed = await compose({
        workDirectory,
        kind,
        wall: walls[kind],
        shotPng,
        window,
        rect,
        name: shot.name,
        scale: shot.scale ?? SCALE,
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
