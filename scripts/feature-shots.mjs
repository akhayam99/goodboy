import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  appVersionOf,
  chromePathOf,
  DEFAULT_SHOT_URL,
  recipeOf,
  recordFigure,
} from './lib/figures.mjs';
import { frozenClockSource } from './lib/frozenClock.mjs';
import { countLoading, hasReadError, healReads } from './lib/glassHeal.mjs';

const ROOT_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIRECTORY = resolve(
  process.env.GOODBOY_MEDIA_DIR ?? resolve(ROOT_DIRECTORY, '..', 'goodboy-media'),
  'features',
);

const THEMES = ['dark', 'light'];
const BOOT_ATTEMPTS = 160;

const STAGE = {
  dark: {
    gradient: 'linear-gradient(160deg, #3a485c 0%, #232d3b 46%, #161d27 100%)',
    line: 'rgb(255 255 255 / 0.06)',
    edge: 'rgb(255 255 255 / 0.1)',
  },
  light: {
    gradient: 'linear-gradient(160deg, #d3dce8 0%, #e2e8f0 46%, #edf1f6 100%)',
    line: 'rgb(16 17 19 / 0.06)',
    edge: 'rgb(16 17 19 / 0.1)',
  },
};

const USAGE = `usage: node scripts/feature-shots.mjs --scene <key&params> --out <name>
  [--selector <css>] [--clip x,y,w,h] [--window 1280x800] [--pad 24]
  [--scale 3] [--wait 5000] [--frame-pad 12] [--themes dark,light]
  [--click "Text one,Text two"] [--scroll <css>] [--hover <css>] [--version x.y.z]
  [--base http://localhost:5230] [--out-dir <folder>] [--frozen-at 2026-11-05T16:00:00]
       node scripts/feature-shots.mjs --scene <key&params> --probe <css> [--window 1280x800]`;

const parseArgs = (argv) => {
  const args = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index]?.replace(/^--/, '');
    if (!key || argv[index + 1] === undefined) {
      throw new Error(USAGE);
    }
    args[key] = argv[index + 1];
  }
  if (!args.scene || (!args.out && !args.probe)) {
    throw new Error(USAGE);
  }
  const [width, height] = (args.window ?? '1280x800').split('x').map(Number);
  return {
    scene: args.scene,
    out: args.out,
    selector: args.selector ?? null,
    probe: args.probe ?? null,
    clip: args.clip ? args.clip.split(',').map(Number) : null,
    width,
    height,
    pad: Number(args.pad ?? 24),
    scale: Number(args.scale ?? 3),
    wait: Number(args.wait ?? 5000),
    framePad: Number(args['frame-pad'] ?? 12),
    click: args.click ? args.click.split(',') : [],
    hover: args.hover ?? null,
    scroll: args.scroll ?? null,
    version: args.version ?? null,
    outDir: args['out-dir'] === undefined ? null : resolve(args['out-dir']),
    frozenAt: args['frozen-at'] === undefined ? null : Date.parse(args['frozen-at']),
    themes: (args.themes ?? THEMES.join(',')).split(','),
    base: args.base ?? process.env.GOODBOY_SHOT_URL ?? DEFAULT_SHOT_URL,
  };
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const portOf = async ({ profile }) => {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 150; attempt += 1) {
    if (existsSync(portFile)) {
      const port = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
      if (port > 0) {
        return port;
      }
    }
    await sleep(200);
  }
  throw new Error('Chrome did not open a devtools port');
};

const openChrome = async ({ width, height }) => {
  const profile = mkdtempSync(join(tmpdir(), 'feature-shots-'));
  const chrome = spawn(
    chromePathOf(),
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--disable-site-isolation-trials',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const close = () => {
    try {
      chrome.kill('SIGKILL');
    } catch {}
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  };
  try {
    const port = await portOf({ profile });
    const send = await connect({ port });
    const openTab = () => openPage({ port });
    return { send, openTab, close };
  } catch (error) {
    close();
    throw error;
  }
};

const connect = async ({ port }) => {
  let targets = null;
  for (let attempt = 0; attempt < 60 && !targets; attempt += 1) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    } catch {
      await sleep(200);
    }
  }
  const page = targets?.find((target) => target.type === 'page');
  if (!page) {
    throw new Error('no page target');
  }
  return attach({ page });
};

const openPage = async ({ port }) => {
  const address = `http://127.0.0.1:${port}/json/new?about:blank`;
  const page = await (await fetch(address, { method: 'PUT' })).json();
  return attach({ page });
};

const attach = async ({ page }) => {
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener('open', done);
    socket.addEventListener('error', () => fail(new Error('devtools socket did not open')));
  });
  let sequence = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  });
  return (method, params = {}) =>
    new Promise((done) => {
      sequence += 1;
      pending.set(sequence, done);
      socket.send(JSON.stringify({ id: sequence, method, params }));
    });
};

const callInPage = async ({ send, pageFunction, argument }) => {
  const documentHandle = await send('Runtime.evaluate', { expression: 'document' });
  const response = await send('Runtime.callFunctionOn', {
    objectId: documentHandle.result?.result?.objectId,
    functionDeclaration: pageFunction.toString(),
    arguments: [{ value: argument }],
    returnByValue: true,
  });
  return response.result?.result?.value;
};

function boxOf(selector) {
  const element = this.querySelector(selector);
  if (!element) {
    return null;
  }
  const rect = element.getBoundingClientRect();
  return [rect.x, rect.y, rect.width, rect.height];
}

function centerOf(selector) {
  const element = this.querySelector(selector);
  if (!element) {
    return null;
  }
  const rect = element.getBoundingClientRect();
  return [rect.x + rect.width / 2, rect.y + rect.height / 2];
}

function scrollToTop({ selector }) {
  const element = this.querySelector(selector);
  if (element === null) {
    return false;
  }
  element.scrollIntoView({ block: 'start' });
  return true;
}

function clickText(text) {
  const targets = [
    ...this.querySelectorAll('button, [role="tab"], [role="menuitem"], [role="button"], a'),
  ];
  const target = targets.find(
    (element) =>
      (element.textContent ?? '').trim().startsWith(text) ||
      element.getAttribute('aria-label') === text,
  );
  if (!target) {
    return false;
  }
  target.click();
  return true;
}

function describeMatches(selector) {
  return [...this.querySelectorAll(selector)].slice(0, 40).map((element) => {
    const rect = element.getBoundingClientRect();
    const box = [rect.x, rect.y, rect.width, rect.height].map(Math.round).join(',');
    const classes =
      typeof element.className === 'string' && element.className.trim()
        ? `.${element.className.trim().split(/\s+/).slice(0, 3).join('.')}`
        : '';
    const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 70);
    return `${box}  ${element.tagName.toLowerCase()}${classes}  ${text}`;
  });
}

const BOOTED =
  "document.readyState === 'complete' && document.getElementById('boot-shell') === null && document.body.innerText.trim() !== ''";

const waitForBoot = async ({ send, url }) => {
  for (let attempt = 0; attempt < BOOT_ATTEMPTS; attempt += 1) {
    const booted = await send('Runtime.evaluate', { expression: BOOTED, returnByValue: true });
    if (booted.result?.result?.value === true) {
      return;
    }
    await sleep(250);
  }
  throw new Error(`the app did not start in ${url}`);
};

const captureScene = async ({ send, options, theme }) => {
  await send('Emulation.setDeviceMetricsOverride', {
    width: options.width,
    height: options.height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.enable');
  if (options.frozenAt !== null) {
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: frozenClockSource({ at: options.frozenAt }),
    });
  }
  const url = `${options.base}/?scene=${options.scene}&theme=${theme}`;
  await send('Page.navigate', { url });
  await waitForBoot({ send, url });
  await sleep(options.wait);
  await healReads({ send });
  for (const text of options.click) {
    const isClicked = await callInPage({ send, pageFunction: clickText, argument: text });
    if (isClicked !== true) {
      throw new Error(`no button or tab reads "${text}" in ${url}`);
    }
    await sleep(600);
  }
  if (options.scroll !== null) {
    const isScrolled = await callInPage({
      send,
      pageFunction: scrollToTop,
      argument: { selector: options.scroll },
    });
    if (isScrolled !== true) {
      throw new Error(`scroll ${options.scroll} not found in ${url}`);
    }
    await sleep(600);
  }
  if (options.hover) {
    const center = await callInPage({
      send,
      pageFunction: centerOf,
      argument: options.hover,
    });
    if (!center) {
      throw new Error(`hover ${options.hover} not found in ${url}`);
    }
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: center[0], y: center[1] });
    await sleep(1200);
  }
  if (await hasReadError({ send })) {
    throw new Error(`a "Couldn't read" row is on screen in ${url}`);
  }
  let box;
  if (options.selector) {
    box = await callInPage({ send, pageFunction: boxOf, argument: options.selector });
    if (!box) {
      throw new Error(`selector ${options.selector} not found in ${url}`);
    }
    const [x, y, w, h] = box;
    const left = Math.max(0, x - options.pad);
    const top = Math.max(0, y - options.pad);
    const right = Math.min(options.width, x + w + options.pad);
    const bottom = Math.min(options.height, y + h + options.pad);
    box = [left, top, right - left, bottom - top];
  } else {
    box = options.clip ?? [0, 0, options.width, options.height];
  }
  const [x, y, w, h] = box.map(Math.round);
  if ((await countLoading({ send, box: [x, y, w, h] })) > 0) {
    throw new Error(`a part of the picture is still loading in ${url}`);
  }
  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x, y, width: w, height: h, scale: options.scale },
  });
  if (!shot.result?.data) {
    throw new Error(`capture failed ${JSON.stringify(shot.error ?? {})}`);
  }
  return { png: shot.result.data, width: w, height: h };
};

const probeScene = async ({ send, options }) => {
  await send('Emulation.setDeviceMetricsOverride', {
    width: options.width,
    height: options.height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.enable');
  await send('Page.navigate', { url: `${options.base}/?scene=${options.scene}&theme=dark` });
  await sleep(options.wait);
  const rows = await callInPage({ send, pageFunction: describeMatches, argument: options.probe });
  console.log((rows ?? []).join('\n') || 'no match');
};

const FRAME_RADIUS = 16;
const FRAME_BORDER = 1;
const VIEW_RADIUS_MIN = 8;

const viewRadiusOf = ({ framePad }) =>
  Math.max(VIEW_RADIUS_MIN, FRAME_RADIUS - framePad - FRAME_BORDER);

const frameHtml = ({ png, width, height, framePad, theme }) => {
  const stage = STAGE[theme];
  const viewRadius = viewRadiusOf({ framePad });
  return `<!doctype html><html><head><style>
html,body{margin:0;background:transparent}
.stage{display:inline-block;padding:${framePad}px;border-radius:${FRAME_RADIUS}px;background:${stage.gradient};box-shadow:inset 0 0 0 1px ${stage.line}}
.view{display:block;width:${width}px;height:${height}px;border-radius:${viewRadius}px;overflow:hidden;box-shadow:0 0 0 1px ${stage.edge}}
.view img{display:block;width:${width}px;height:${height}px}
</style></head><body><div class="stage"><div class="view"><img src="data:image/png;base64,${png}"></div></div></body></html>`;
};

const composeFrame = async ({ openTab, capture, options, theme, workDirectory }) => {
  const frameWidth = capture.width + options.framePad * 2;
  const frameHeight = capture.height + options.framePad * 2;
  const htmlPath = join(workDirectory, `${theme}.html`);
  writeFileSync(htmlPath, frameHtml({ ...capture, framePad: options.framePad, theme }));
  const send = await openTab();
  await send('Emulation.setDeviceMetricsOverride', {
    width: frameWidth,
    height: frameHeight,
    deviceScaleFactor: options.scale,
    mobile: false,
  });
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await send('Page.navigate', { url: `file://${htmlPath}` });
  await sleep(800);
  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width: frameWidth, height: frameHeight, scale: 1 },
  });
  await send('Page.close');
  if (!shot.result?.data) {
    throw new Error(`frame failed ${JSON.stringify(shot.error ?? {})}`);
  }
  const pngPath = join(workDirectory, `${theme}.png`);
  writeFileSync(pngPath, Buffer.from(shot.result.data, 'base64'));
  const outPath = join(options.outDir ?? OUT_DIRECTORY, `${options.out}-${theme}.webp`);
  execFileSync('cwebp', [
    '-quiet',
    '-q',
    '86',
    '-alpha_q',
    '100',
    '-m',
    '6',
    pngPath,
    '-o',
    outPath,
  ]);
  return {
    outPath,
    pixels: `${frameWidth * options.scale}x${frameHeight * options.scale}`,
    frameWidth,
  };
};

const main = async () => {
  const options = parseArgs(process.argv.slice(2));
  const workDirectory = mkdtempSync(join(tmpdir(), 'feature-frame-'));
  const chrome = await openChrome({ width: options.width, height: options.height });
  const timer = setTimeout(() => {
    console.error('feature-shots: timeout');
    chrome.close();
    process.exit(1);
  }, 240000);
  try {
    if (options.probe) {
      await probeScene({ send: chrome.send, options });
      return;
    }
    for (const theme of options.themes) {
      const capture = await captureScene({ send: chrome.send, options, theme });
      const { outPath, pixels, frameWidth } = await composeFrame({
        openTab: chrome.openTab,
        capture,
        options,
        theme,
        workDirectory,
      });
      const kilobytes = Math.round(statSync(outPath).size / 1024);
      console.log(
        `shot ok: ${outPath} ${pixels} ${kilobytes} KB (clip ${capture.width}x${capture.height} css, frame ${frameWidth} css wide)`,
      );
    }
    if (options.outDir !== null) {
      return;
    }
    const version = appVersionOf({ override: options.version ?? undefined });
    recordFigure({
      key: `features/${options.out}`,
      version,
      recipe: recipeOf({ argv: process.argv.slice(2) }),
    });
    console.log(`figures.json: features/${options.out} is Goodboy ${version}`);
  } finally {
    clearTimeout(timer);
    chrome.close();
    rmSync(workDirectory, { recursive: true, force: true });
  }
};

main().catch((error) => {
  console.error(`feature-shots: ${error.message}`);
  process.exit(1);
});
