import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demoStepProblemOf } from './lib/demoStepProblemOf.mjs';
import { demoWalkArgsOf } from './lib/demoWalkArgsOf.mjs';
import { chromePathOf, DEFAULT_SHOT_URL } from './lib/figures.mjs';

const CHAPTERS_MODULE = '/src/app/components/MockScene/demo/demoChapters.ts';
const COACH_WAIT_MS = 25_000;
const RESULT_WAIT_MS = 30_000;
const ADVANCE_WAIT_MS = 10_000;
const EVALUATE_WAIT_MS = 15_000;
const SETTLE_WAIT_MS = 12_000;
const ANCHOR_FALLBACK_MS = 3_000;
const BRIEF_WAIT_MS = 6_000;
const BRIEF_POLL_MS = 40;
const BRIEF_STEP = 'bring-start';
const STORY_CONTENT_MODULE = '/src/app/components/MockScene/scenes/story/storyContent.ts';
const LOAD_ATTEMPTS = 4;
const WALK_LIMIT_MS = 8 * 60 * 1000;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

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
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener('open', done);
    socket.addEventListener('error', () => fail(new Error('devtools socket did not open')));
  });
  let sequence = 0;
  const pending = new Map();
  const errors = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      errors.push((details.exception?.description ?? details.text).slice(0, 300));
    }
  });
  const send = (method, params = {}) =>
    new Promise((done) => {
      sequence += 1;
      pending.set(sequence, done);
      socket.send(JSON.stringify({ id: sequence, method, params }));
    });
  return { send, errors, close: () => socket.close() };
};

const openChrome = async ({ width, height }) => {
  const port = 9400 + Math.floor(Math.random() * 500);
  const profile = mkdtempSync(join(tmpdir(), 'demo-walk-'));
  const chrome = spawn(
    chromePathOf(),
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${port}`,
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
    const session = await connect({ port });
    return { ...session, close: () => [session.close(), close()] };
  } catch (error) {
    close();
    throw error;
  }
};

const stateSource = `(() => {
  const rectOf = (box) => box === null ? null : { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) };
  const coach = document.querySelector('[data-testid=demo-coach-mark]');
  const ring = coach === null ? null : coach.querySelector('div.ring-2');
  const callout = document.querySelector('[data-testid=demo-dock]');
  const stage = document.querySelector('[data-testid=demo-stage]');
  const stageBox = stage === null ? null : stage.getBoundingClientRect();
  const guideLayers = stage === null ? [] : [...stage.children].filter((child) => child.tagName !== 'IFRAME' && child.dataset.testid !== 'demo-coach-mark' && child.dataset.testid !== 'demo-stage-loading').map((child) => child.dataset.testid ?? child.tagName.toLowerCase()).concat(coach === null ? [] : [...coach.children].filter((child) => !child.classList.contains('ring-2')).map((child) => child.dataset.testid ?? child.tagName.toLowerCase()));
  const ticks = [...document.querySelectorAll('nav[aria-label="Playground groups"] button')].map((item) => ({ label: item.textContent.trim(), isCurrent: item.dataset.selected === 'true', access: item.dataset.access ?? null }));
  const frame = [...document.querySelectorAll('iframe')].find((item) => item.dataset.shown === 'true' && item.title === 'Goodboy app') ?? null;
  const frameBox = frame === null ? null : frame.getBoundingClientRect();
  const scale = frame === null || frame.offsetWidth === 0 ? 1 : frameBox.width / frame.offsetWidth;
  const chrome = frame === null || frame.contentDocument === null ? [] : [...frame.contentDocument.querySelectorAll('[data-shell-rail], [data-tool-rail]')].map((element) => {
    const box = element.getBoundingClientRect();
    return rectOf({ x: frameBox.x + box.x * scale, y: frameBox.y + box.y * scale, width: box.width * scale, height: box.height * scale });
  });
  return {
    hash: location.hash,
    header: document.querySelector('[data-testid=demo-instruction]')?.textContent ?? null,
    step: callout?.dataset.kind === 'press' ? callout.firstElementChild?.textContent ?? null : null,
    ticks,
    stage: rectOf(stageBox),
    guideLayers,
    ring: ring === null ? null : rectOf(ring.getBoundingClientRect()),
    callout: callout === null ? null : rectOf(callout.getBoundingClientRect()),
    chrome,
    slot: ([...document.querySelectorAll('[data-testid=demo-dock] button')].some((item) => item.textContent.includes('Show control')) ? 'show-control' : null),
    frame: frame === null ? null : { src: frame.getAttribute('src'), rect: rectOf(frameBox) },
  };
})()`;

const targetSource = ({ x, y }) => `(() => {
  const frame = [...document.querySelectorAll('iframe')].find((item) => item.dataset.shown === 'true' && item.title === 'Goodboy app');
  if (frame === undefined) {
    return null;
  }
  const box = frame.getBoundingClientRect();
  const scale = box.width / frame.offsetWidth;
  const element = frame.contentDocument.elementFromPoint((${x} - box.x) / scale, (${y} - box.y) / scale);
  if (element === null) {
    return null;
  }
  const found = element.closest('button, a, [role=radio], [role=button], input, textarea, [role=menuitem], [role=tab]');
  const control = found ?? element;
  return {
    isControl: found !== null,
    tag: control.tagName.toLowerCase(),
    label: control.getAttribute('aria-label') ?? control.textContent.trim().replace(/\\s+/g, ' ').slice(0, 80),
    anchor: control.closest('[data-demo-anchor]')?.dataset.demoAnchor ?? null,
    isDisabled: control.disabled === true || control.getAttribute('aria-disabled') === 'true',
  };
})()`;

const CONTROLS =
  'button, a, [role=radio], [role=button], [role=option], [role=tab], input, textarea';

const controlInRingSource = ({ ring, anchor }) => `(() => {
  const frame = [...document.querySelectorAll('iframe')].find((item) => item.dataset.shown === 'true' && item.title === 'Goodboy app');
  if (frame === undefined || frame.contentDocument === null) {
    return null;
  }
  const box = frame.getBoundingClientRect();
  const scale = box.width / frame.offsetWidth;
  const centers = [...frame.contentDocument.querySelectorAll('${CONTROLS}')]
    .filter((item) => item.disabled !== true && item.getAttribute('aria-disabled') !== 'true')
    .filter((item) => item.closest('[data-demo-anchor]')?.dataset.demoAnchor === ${JSON.stringify(anchor)})
    .map((item) => {
      const rect = item.getBoundingClientRect();
      return {
        x: box.x + (rect.x + rect.width / 2) * scale,
        y: box.y + (rect.y + rect.height / 2) * scale,
        area: rect.width * rect.height,
      };
    })
    .filter((center) => center.area > 0 && center.x >= ${ring.x} && center.x <= ${ring.x + ring.w} && center.y >= ${ring.y} && center.y <= ${ring.y + ring.h})
    .sort((left, right) => left.area - right.area);
  return centers.length === 0 ? null : { x: Math.round(centers[0].x), y: Math.round(centers[0].y) };
})()`;

const briefTextSource = `(() => {
  const frame = [...document.querySelectorAll('iframe')].find((item) => item.dataset.shown === 'true' && item.title === 'Goodboy app');
  if (frame === undefined || frame.contentDocument === null) {
    return null;
  }
  const field = frame.contentDocument.querySelector('textarea[placeholder^="Describe the goal"]');
  return field === null ? null : field.value;
})()`;

const perfInstallSource = `(() => {
  try {
    const top = window.top;
    top.__walkPerf = top.__walkPerf || { shift: 0, longs: [], sources: [] };
    const describe = (node) => {
      if (node === null || node === undefined || node.nodeType !== 1) {
        return null;
      }
      const parts = [];
      for (let item = node; item !== null && item.nodeType === 1 && parts.length < 4; item = item.parentElement) {
        const marks = ['data-testid', 'data-demo-anchor', 'data-slot', 'aria-label', 'role'].map((name) => item.getAttribute(name) === null ? '' : '[' + name + '=' + item.getAttribute(name) + ']').join('');
        parts.push(item.tagName.toLowerCase() + marks + (marks === '' ? '.' + String(item.className).split(' ').slice(0, 3).join('.') : ''));
      }
      return parts.join(' < ');
    };
    const rectOf = (rect) => ({ x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) });
    const watch = (type, onEntry) => {
      try {
        new PerformanceObserver((list) => list.getEntries().forEach(onEntry)).observe({ type, buffered: true });
      } catch {}
    };
    const INPUT_WINDOW_MS = 500;
    window.addEventListener('pointerdown', () => {
      top.__walkPerf.inputAt = Math.round(performance.timeOrigin + performance.now());
    }, true);
    const isAfterInput = (at) => {
      const inputAt = top.__walkPerf.inputAt;
      return typeof inputAt === 'number' && at >= inputAt && at - inputAt <= INPUT_WINDOW_MS;
    };
    watch('layout-shift', (entry) => {
      if (entry.hadRecentInput !== true && !isAfterInput(Math.round(performance.timeOrigin + entry.startTime))) {
        top.__walkPerf.shift += entry.value;
        top.__walkPerf.sources.push({
          value: Math.round(entry.value * 1000) / 1000,
          at: Math.round(performance.timeOrigin + entry.startTime),
          isTop: window === top,
          nodes: (entry.sources || []).map((source) => ({ node: describe(source.node), from: rectOf(source.previousRect), to: rectOf(source.currentRect) })),
        });
      }
    });
    watch('longtask', (entry) => top.__walkPerf.longs.push(Math.round(entry.duration)));
  } catch {}
})();`;

const perfTakeSource = `(() => {
  const perf = window.__walkPerf;
  if (perf === undefined) {
    return null;
  }
  const taken = { shift: Math.round(perf.shift * 1000) / 1000, longTaskMs: Math.max(0, ...perf.longs), sources: perf.sources.sort((left, right) => right.value - left.value).slice(0, 8) };
  perf.shift = 0;
  perf.longs = [];
  perf.sources = [];
  return taken;
})()`;

const showControlSource = `(() => {
  const button = [...document.querySelectorAll('[data-testid=demo-dock] button')].find((item) => item.textContent.includes('Show control'));
  if (button === undefined) {
    return null;
  }
  const box = button.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
})()`;

const INPUT_WINDOW_MS = 500;

const shiftLinesOf = ({ entry }) =>
  (entry.shiftSources ?? []).slice(0, 5).map((source) => {
    const moved = source.nodes
      .slice(0, 2)
      .map((item) => `${item.node} ${JSON.stringify(item.from)} -> ${JSON.stringify(item.to)}`)
      .join(' ;; ');
    const timing =
      source.afterClickMs >= 0 && source.afterClickMs <= INPUT_WINDOW_MS
        ? `${source.afterClickMs} ms after the press`
        : `${source.afterClickMs} ms from the press`;
    return `    ${source.value} (${timing}) ${moved}`;
  });

const isMeeting = ({ left, right }) =>
  left.x < right.x + right.w &&
  left.x + left.w > right.x &&
  left.y < right.y + right.h &&
  left.y + left.h > right.y;

const createPage = ({ send }) => {
  const trace = [];
  const evaluate = async ({ expression }) => {
    const response = await Promise.race([
      send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }),
      sleep(EVALUATE_WAIT_MS).then(() => null),
    ]);
    if (response === null || response.result?.exceptionDetails) {
      return null;
    }
    return response.result?.result?.value ?? null;
  };
  const click = async ({ x, y }) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await sleep(120);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
  };
  const waitFor = async ({ isDone, ms }) => {
    const start = Date.now();
    let state = null;
    trace.length = 0;
    while (Date.now() - start < ms) {
      state = await evaluate({ expression: stateSource });
      if (state !== null) {
        const mark = `${state.step ?? '-'} | ${state.header ?? '-'}`;
        if (trace.at(-1)?.mark !== mark) {
          trace.push({ ms: Date.now() - start, mark });
        }
      }
      if (state !== null && isDone({ state })) {
        return { state, ms: Date.now() - start };
      }
      await sleep(100);
    }
    return { state, ms: -1 };
  };
  const waitForBrief = async ({ brief }) => {
    const start = Date.now();
    while (Date.now() - start < BRIEF_WAIT_MS) {
      if ((await evaluate({ expression: briefTextSource })) === brief) {
        return true;
      }
      await sleep(BRIEF_POLL_MS);
    }
    return false;
  };
  const sameRing = ({ left, right }) =>
    left !== null &&
    right !== null &&
    left.x === right.x &&
    left.y === right.y &&
    left.w === right.w &&
    left.h === right.h;
  const settle = async ({ hint, isShown }) => {
    const start = Date.now();
    let previous = null;
    let latest = { state: null, target: null, click: null, isSettled: false };
    while (Date.now() - start < SETTLE_WAIT_MS) {
      const state = await evaluate({ expression: stateSource });
      if (state === null || !isShown({ state })) {
        await sleep(100);
        continue;
      }
      const { ring } = state;
      const center = { x: ring.x + ring.w / 2, y: ring.y + ring.h / 2 };
      const isStill = sameRing({ left: previous, right: ring });
      previous = ring;
      const target = await evaluate({ expression: targetSource(center) });
      latest = { state, target, click: null, isSettled: false };
      if (isStill && target?.isControl === true && target.isDisabled === false) {
        return { ...latest, isSettled: true };
      }
      if (
        isStill &&
        Date.now() - start > ANCHOR_FALLBACK_MS &&
        target?.isControl !== true &&
        target?.anchor != null
      ) {
        const click = await evaluate({
          expression: controlInRingSource({ ring, anchor: target.anchor }),
        });
        if (click !== null) {
          return { state, target, click, isSettled: true };
        }
      }
      await sleep(150);
    }
    const state = latest.state ?? (await evaluate({ expression: stateSource }));
    return { ...latest, state };
  };
  return { evaluate, click, waitFor, waitForBrief, settle, trace };
};

const walkStep = async ({ page, chapter, hint, index, shoot, brief }) => {
  const entry = { group: chapter.title, id: hint.id };
  const instruction = hint.instruction.replace(/\*\*/g, '');
  await page.evaluate({ expression: perfTakeSource });
  const isShown = ({ state }) =>
    state.header === instruction && state.ring !== null && state.callout !== null;
  let shown = await page.waitFor({ isDone: isShown, ms: COACH_WAIT_MS });
  if (shown.ms < 0 && shown.state?.slot) {
    const slot = await page.evaluate({ expression: showControlSource });
    if (slot !== null) {
      await page.click(slot);
    }
    shown = await page.waitFor({ isDone: isShown, ms: ADVANCE_WAIT_MS });
  }
  entry.coachMs = shown.ms;
  entry.state = shown.state;
  if (shown.ms < 0) {
    await shoot({ kind: 'coach' });
    return { ...entry, problem: 'coach never showed' };
  }
  await sleep(500);
  const settled = await page.settle({ hint, isShown });
  entry.isSettled = settled.isSettled;
  entry.usedFallback = settled.click !== null;
  const { ring, callout } = settled.state;
  const center = { x: ring.x + ring.w / 2, y: ring.y + ring.h / 2 };
  entry.target = settled.target;
  entry.guideLayers = settled.state.guideLayers;
  entry.dockCoversApp =
    settled.state.stage !== null &&
    callout !== null &&
    isMeeting({ left: callout, right: settled.state.stage });
  await shoot({ kind: 'coach' });
  await page.click(settled.click ?? center);
  entry.clickAt = Math.round(
    (await page.evaluate({ expression: 'performance.timeOrigin + performance.now()' })) ?? -1,
  );
  if (hint.id === BRIEF_STEP) {
    entry.hasBrief = await page.waitForBrief({ brief });
  }
  const isLast = index === chapter.hints.length - 1;
  const hasMoved = ({ state }) => state.hash !== '' && state.hash !== `#${chapter.id}`;
  const done = await page.waitFor({
    isDone: ({ state }) =>
      (state.step !== null && state.step !== settled.state.step) || (isLast && hasMoved({ state })),
    ms: RESULT_WAIT_MS,
  });
  entry.resultMs = done.ms;
  entry.resultTrace = [...page.trace];
  entry.headerAfter = done.state?.header ?? null;
  await sleep(300);
  const perf = await page.evaluate({ expression: perfTakeSource });
  entry.layoutShift = perf?.shift ?? 0;
  entry.longTaskMs = perf?.longTaskMs ?? 0;
  entry.shiftSources = (perf?.sources ?? []).map((source) => ({
    ...source,
    afterClickMs: source.at - entry.clickAt,
  }));
  await shoot({ kind: 'result' });
  if (isLast) {
    const moved = await page.waitFor({
      isDone: hasMoved,
      ms: ADVANCE_WAIT_MS,
    });
    entry.advancedTo = moved.state?.hash ?? null;
    entry.advanceMs = moved.ms;
  }
  const problem = demoStepProblemOf({ entry });
  return problem === undefined ? entry : { ...entry, problem };
};

const main = async () => {
  const options = demoWalkArgsOf({
    argv: process.argv.slice(2),
    fallbackBase: process.env.GOODBOY_SHOT_URL ?? DEFAULT_SHOT_URL,
  });
  const { outDir, width, height, theme, only, stopAfter, clip, base } = options;
  mkdirSync(outDir, { recursive: true });
  const tag = `${width}x${height}-${theme}`;
  const chrome = await openChrome({ width, height });
  const limit = setTimeout(() => {
    console.log('walk timed out');
    chrome.close();
    process.exit(3);
  }, WALK_LIMIT_MS);
  limit.unref();
  const { send, errors } = chrome;
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: perfInstallSource });
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const page = createPage({ send });
  let chapters = null;
  for (let attempt = 0; attempt < LOAD_ATTEMPTS && !Array.isArray(chapters); attempt += 1) {
    await send('Page.navigate', { url: `${base}/?scene=demo&theme=${theme}` });
    await sleep(4000);
    chapters = await page.evaluate({
      expression: `import('${CHAPTERS_MODULE}').then((module) => module.DEMO_CHAPTERS.map((chapter) => ({ id: chapter.id, title: chapter.title, hints: chapter.hints.map((hint) => ({ id: hint.id, instruction: hint.instruction })) })))`,
    });
  }
  if (!Array.isArray(chapters)) {
    chrome.close();
    throw new Error(`no demo chapters at ${base}; start the mock dev server first`);
  }
  const brief = await page.evaluate({
    expression: `import('${STORY_CONTENT_MODULE}').then((module) => ['[' + module.STORY_ISSUE.identifier + '] ' + module.STORY_ISSUE.title, '', module.STORY_ISSUE.description].join('\\n'))`,
  });
  if (typeof brief !== 'string') {
    chrome.close();
    throw new Error(`no story brief at ${base}`);
  }
  const log = [];
  const save = ({ closing = null }) =>
    writeFileSync(
      join(outDir, `walk-${tag}.json`),
      JSON.stringify({ log, closing, errors }, null, 2),
    );
  let step = 0;
  let isStopped = false;
  for (const chapter of chapters) {
    for (const [index, hint] of chapter.hints.entries()) {
      if (isStopped) {
        break;
      }
      step += 1;
      const number = String(step).padStart(2, '0');
      const shoot = async ({ kind }) => {
        if (only !== null && !only.has(hint.id)) {
          return;
        }
        const shot = await send(
          'Page.captureScreenshot',
          clip === null
            ? { format: 'png' }
            : { format: 'webp', quality: 80, clip: { ...clip, scale: 1 } },
        );
        writeFileSync(
          join(outDir, `${number}-${hint.id}-${kind}-${tag}.${clip === null ? 'png' : 'webp'}`),
          Buffer.from(shot.result.data, 'base64'),
        );
      };
      const entry = { n: step, ...(await walkStep({ page, chapter, hint, index, shoot, brief })) };
      log.push(entry);
      save({});
      console.log(
        `${number} ${hint.id} ${entry.problem === undefined ? 'ok' : `failed: ${entry.problem}`}`,
      );
      if (entry.layoutShift > 0.05) {
        const lines = shiftLinesOf({ entry });
        writeFileSync(
          join(outDir, `${number}-${hint.id}-shifts-${tag}.txt`),
          `${lines.join('\n')}\n`,
        );
        console.log(lines.join('\n'));
      }
      if (entry.coachMs < 0) {
        chrome.close();
        process.exit(1);
      }
      isStopped = hint.id === stopAfter;
    }
  }
  await sleep(1500);
  const closing = isStopped ? null : await page.evaluate({ expression: stateSource });
  if (only === null && !isStopped) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, `99-closing-${tag}.png`), Buffer.from(shot.result.data, 'base64'));
  }
  save({ closing });
  const failed = log.filter((entry) => entry.problem !== undefined);
  const fallbacks = log.filter((entry) => entry.usedFallback === true).map((entry) => entry.id);
  const named = fallbacks.length === 0 ? '' : ` (${fallbacks.join(', ')})`;
  console.log(
    `walk ${tag}: ${log.length - failed.length} of ${log.length} steps ok, ${fallbacks.length} fallback presses${named}`,
  );
  chrome.close();
  process.exit(failed.length === 0 ? 0 : 1);
};

await main();
