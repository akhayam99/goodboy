import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

import {
  ANNOTATION_LIMIT,
  DevToolsTimeoutError,
  SceneNotReadyError,
  annotationLines,
  failingScenes,
  failureLines,
  inboxAgeFailures,
  isInPart,
  measureInPart,
  measureScene,
  notReadyFailure,
  reportOutcome,
  parseDevToolsPort,
  partOf,
  appendStderrTail,
  CHROME_STDERR_TAIL_LINES,
  readDevToolsPort,
  startWithRetries,
  withChromeStderr,
  summaryLine,
  summaryMarkdown,
  timeCellFailures,
  unmeasuredFailures,
} from './validateScenesBrowser.mjs';
import { headerLineFailures } from './validateScenesHeaderLine.mjs';
import { toolSignalFailures } from './validateScenesToolSignal.mjs';
import { listGridFitFailures } from './validateScenesListGridFit.mjs';
import { terminalFootFailures } from './validateScenesTerminalFoot.mjs';
import { modelsGridFailures } from './validateScenesModelsGrid.mjs';
import { questionCardFailures } from './validateScenesQuestionCard.mjs';
import { rowAlignFailures, rowAlignProbe } from './validateScenesRowAlign.mjs';
import { runTailFitFailures } from './validateScenesRunTailFit.mjs';
import { popoverScrollFailures } from './validateScenesPopoverScroll.mjs';
import {
  frameRowFailures,
  rowStartFailures,
  sidebarMarkFailures,
} from './validateScenesRowStart.mjs';
import { titleBandFailures } from './validateScenesTitleBand.mjs';
import { pageColumnFailures } from './validateScenesPageColumn.mjs';
import { runGraphFailures } from './validateScenesRunGraph.mjs';
import {
  penFailures,
  transcriptFailures,
  weekFailures,
  workSurfaceFailures,
} from './validateScenesWorkSurfaces.mjs';
import { frostFailures } from './validateScenesFrost.mjs';
import { HEAD_HEIGHT_SCENES, headHeightFailures } from './validateScenesHeadHeight.mjs';
import { releaseImageShapeFailures } from './validateScenesReleaseImageShape.mjs';
import { readingHoldFailures } from './validateScenesReadingHold.mjs';
import {
  COLUMN_ROW_SELECTOR,
  columnDriftFailures,
  columnEdgesProbe,
} from './validateScenesColumns.mjs';
import {
  FRAME_SCENES,
  frameFailures,
  frameProbe,
  frameSceneVariants,
  missingFrameScenes,
} from './validateScenesFrame.mjs';
import { LAYER_SCENES, layerFailures, layerScrollMoves } from './validateScenesLayers.mjs';
import { menuRowsFailures, menuRowsProbe } from './validateScenesMenus.mjs';
import { chatMeasureFailures } from './validateScenesChatMeasure.mjs';

const { Window } = createRequire(new URL('../apps/desktop/package.json', import.meta.url))(
  'happy-dom',
);

const withProfile = async (body) => {
  const profile = mkdtempSync(join(tmpdir(), 'validate-scenes-test-'));
  try {
    await body(profile);
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
};

const timeout = () => new DevToolsTimeoutError({ method: 'Runtime.evaluate', timeoutMs: 60_000 });

describe('startWithRetries', () => {
  it('returns the first start that works', async () => {
    let starts = 0;
    const start = async () => {
      starts += 1;
      if (starts < 3) throw new Error('no port');
      return 'session';
    };
    assert.equal(await startWithRetries({ start }), 'session');
    assert.equal(starts, 3);
  });

  it('fails with the last error once every attempt failed', async () => {
    let starts = 0;
    const start = async () => {
      starts += 1;
      throw new Error(`no port ${starts}`);
    };
    await assert.rejects(startWithRetries({ start }), /no port 3/);
    assert.equal(starts, 3);
  });
});

describe('Chrome stderr', () => {
  it('keeps only the last lines', () => {
    const lines = Array.from({ length: CHROME_STDERR_TAIL_LINES + 5 }, (_, i) => `l${i}`);
    const tail = appendStderrTail({ tail: '', chunk: lines.join('\n') });
    assert.equal(tail.split('\n').length, CHROME_STDERR_TAIL_LINES);
    assert.equal(tail.endsWith(`l${CHROME_STDERR_TAIL_LINES + 4}`), true);
  });

  it('joins a line split across two chunks', () => {
    assert.equal(appendStderrTail({ tail: 'par', chunk: 'tial' }), 'partial');
  });

  it('adds the tail to the error, and leaves the error alone when there is none', () => {
    const error = new Error('no port');
    assert.equal(withChromeStderr({ error, stderr: ' \n' }), error);
    assert.equal(withChromeStderr({ error, stderr: 'sandbox\n' }).message, 'no port\nsandbox');
  });
});

describe('readDevToolsPort', () => {
  it('reads the port from the first line of DevToolsActivePort', async () => {
    await withProfile(async (profile) => {
      writeFileSync(join(profile, 'DevToolsActivePort'), '41873\n/devtools/browser/abc\n');
      assert.equal(await readDevToolsPort({ profile }), 41873);
    });
  });

  it('waits for Chrome to write the file', async () => {
    await withProfile(async (profile) => {
      let polls = 0;
      const pause = async () => {
        polls += 1;
        if (polls === 3) {
          writeFileSync(join(profile, 'DevToolsActivePort'), '40123\n/devtools/browser/abc\n');
        }
      };
      assert.equal(await readDevToolsPort({ profile, pause }), 40123);
      assert.equal(polls, 3);
    });
  });

  it('gives up when the file never appears', async () => {
    await withProfile(async (profile) => {
      await assert.rejects(
        readDevToolsPort({ profile, timeoutMs: 300, pause: async () => {} }),
        /did not write DevToolsActivePort/,
      );
    });
  });

  it('stops waiting as soon as Chrome exits', async () => {
    await withProfile(async (profile) => {
      let waits = 0;
      await assert.rejects(
        readDevToolsPort({
          profile,
          hasExited: () => waits === 2,
          pause: async () => {
            waits += 1;
          },
        }),
        /exited before DevTools was ready/,
      );
      assert.equal(waits, 2);
    });
  });

  it('ignores a port file left by a Chrome that already exited', async () => {
    await withProfile(async (profile) => {
      writeFileSync(join(profile, 'DevToolsActivePort'), '41873\n/devtools/browser/x\n');
      await assert.rejects(
        readDevToolsPort({ profile, hasExited: () => true }),
        /exited before DevTools was ready/,
      );
    });
  });

  it('rejects a file that holds no port', () => {
    assert.equal(parseDevToolsPort({ text: '' }), null);
    assert.equal(parseDevToolsPort({ text: 'nope\n/devtools' }), null);
    assert.equal(parseDevToolsPort({ text: '0\n' }), null);
    assert.equal(parseDevToolsPort({ text: '70000\n' }), null);
  });
});

describe('measureScene', () => {
  it('retries once and returns the second result', async () => {
    let calls = 0;
    const outcome = await measureScene({
      scene: 'activity-run',
      task: async () => {
        calls += 1;
        if (calls === 1) throw timeout();
        return 'ok';
      },
    });
    assert.equal(outcome, 'ok');
    assert.equal(calls, 2);
  });

  it('names the scene and the call when the retry times out too', async () => {
    let calls = 0;
    await assert.rejects(
      measureScene({
        scene: 'activity-run',
        task: async () => {
          calls += 1;
          throw timeout();
        },
      }),
      { message: 'scene activity-run: Runtime.evaluate timed out after 60s' },
    );
    assert.equal(calls, 2);
  });

  it('does not retry an error that is not a timeout', async () => {
    let calls = 0;
    await assert.rejects(
      measureScene({
        scene: 'inbox',
        task: async () => {
          calls += 1;
          throw new Error('Chrome DevTools connection failed');
        },
      }),
      { message: 'Chrome DevTools connection failed' },
    );
    assert.equal(calls, 1);
  });
});

describe('a share of the measures', () => {
  it('is the whole run when nobody asks for a share', () => {
    const part = partOf({ text: undefined });
    assert.ok([0, 1, 2].every((place) => isInPart({ place, part })));
  });

  it('gives every measure to one share and no measure to two', () => {
    const parts = ['1/4', '2/4', '3/4', '4/4'].map((text) => partOf({ text }));
    for (let place = 0; place < 10; place += 1) {
      assert.equal(parts.filter((part) => isInPart({ place, part })).length, 1);
    }
  });

  it('refuses a share that does not exist', () => {
    for (const text of ['0/4', '5/4', '1', 'x/4', '']) {
      assert.throws(() => partOf({ text }), /--part takes a share/);
    }
  });
});

describe('measureInPart', () => {
  const sceneOf = ({ index }) => `scene-${index}`;

  it('runs its share, keeps the failures and goes on after a scene that never got ready', async () => {
    const failures = [];
    const measure = measureInPart({ part: '1/2', failures });
    const ran = [];
    for (let index = 0; index < 4; index += 1) {
      const scene = sceneOf({ index });
      await measure({
        scene,
        task: async () => {
          ran.push(scene);
          if (index === 0) {
            throw new SceneNotReadyError({ scene });
          }
          return { failures: [{ scene, check: 'too wide' }], wraps: 0 };
        },
      });
    }
    assert.deepEqual(ran, ['scene-0', 'scene-2']);
    assert.deepEqual(
      failures.map(({ scene }) => scene),
      ['scene-0', 'scene-2'],
    );
  });

  it('stops on any other error', async () => {
    const measure = measureInPart({ part: undefined, failures: [] });
    await assert.rejects(
      () =>
        measure({
          scene: 'board',
          task: async () => {
            throw new Error('the probe is broken');
          },
        }),
      /the probe is broken/,
    );
  });
});

describe('reportOutcome', () => {
  const outputOf = ({ crash }) => {
    const folder = mkdtempSync(join(tmpdir(), 'scene-outcome-'));
    const file = join(folder, 'output');
    writeFileSync(file, '');
    const { GITHUB_ACTIONS, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
    process.env.GITHUB_OUTPUT = file;
    delete process.env.GITHUB_ACTIONS;
    delete process.env.GITHUB_STEP_SUMMARY;
    try {
      reportOutcome({
        failures: [{ scene: 'board', check: 'too wide' }],
        crash,
        startedAt: Date.now(),
      });
      return readFileSync(file, 'utf8');
    } finally {
      for (const [name, value] of Object.entries({
        GITHUB_ACTIONS,
        GITHUB_OUTPUT,
        GITHUB_STEP_SUMMARY,
      })) {
        if (value === undefined) {
          delete process.env[name];
        } else {
          process.env[name] = value;
        }
      }
      rmSync(folder, { recursive: true, force: true });
    }
  };

  it('says it measured everything even when a measure failed', () => {
    assert.equal(outputOf({ crash: null }), 'measured=yes\n');
  });

  it('never says so after a crash, so a crash is no proof for a release', () => {
    assert.equal(outputOf({ crash: new Error('the probe is broken') }), '');
  });
});

describe('failureLines', () => {
  it('prints the scene, the check and the details of every failure', () => {
    const failures = [
      { scene: 'agentlead', check: 'a menu trigger opens to fewer than two rows', short: [1] },
      { scene: 'inbox', check: 'task age wraps', width: 880 },
    ];
    assert.deepEqual(failureLines({ failures }), [
      'failure agentlead: a menu trigger opens to fewer than two rows {"short":[1]}',
      'failure inbox: task age wraps {"width":880}',
    ]);
  });
});

describe('summaryLine', () => {
  it('says ok when nothing failed', () => {
    assert.equal(
      summaryLine({ scenes: failingScenes({ failures: [], error: null }) }),
      'scene measures: ok',
    );
  });

  it('names the scenes that failed a check', () => {
    const failures = [{ scene: 'inbox' }, { scene: 'inbox' }, { scene: 'plan-drawer-waiting' }];
    assert.equal(
      summaryLine({ scenes: failingScenes({ failures, error: null }) }),
      'scene measures: failed in inbox, plan-drawer-waiting',
    );
  });

  it('names the scene from a timeout', () => {
    const error = new Error('scene activity-run: Runtime.evaluate timed out after 60s');
    assert.equal(
      summaryLine({ scenes: failingScenes({ failures: [], error }) }),
      'scene measures: failed in activity-run',
    );
  });
});

describe('a scene that measured nothing', () => {
  it('prints crashed when a probe threw and no scene is named', () => {
    const crash = new Error('{"text":"Uncaught"}');
    assert.equal(
      summaryLine({ scenes: failingScenes({ failures: [], error: crash }), crash }),
      'scene measures: crashed',
    );
  });

  it('keeps naming the scene when the crash carries one', () => {
    const crash = new Error('scene activity-run: Runtime.evaluate timed out after 60s');
    assert.equal(
      summaryLine({ scenes: failingScenes({ failures: [], error: crash }), crash }),
      'scene measures: failed in activity-run',
    );
  });

  it('names a scene that never became ready, in the shape failingScenes reads', () => {
    const error = new SceneNotReadyError({ scene: 'confirmpopover&v=rich' });
    assert.equal(error.message, 'scene confirmpopover&v=rich: did not become ready');
    assert.deepEqual(failingScenes({ failures: [], error }), ['confirmpopover&v=rich']);
    assert.deepEqual(notReadyFailure({ error }), {
      scene: 'confirmpopover&v=rich',
      check: 'scene did not become ready',
    });
  });

  it('fails a subject count of zero and passes any other count', () => {
    assert.deepEqual(
      unmeasuredFailures({ scene: 'inbox', width: 880, subject: 'task ages', count: 0 }),
      [{ scene: 'inbox', width: 880, check: 'measured 0 task ages' }],
    );
    assert.deepEqual(unmeasuredFailures({ scene: 'inbox', subject: 'task ages', count: 3 }), []);
    assert.deepEqual(unmeasuredFailures({ scene: 'menus', subject: 'menu triggers', count: 0 }), [
      { scene: 'menus', check: 'measured 0 menu triggers' },
    ]);
  });

  it('fails an inbox with no task age, and a feed with no time cell', () => {
    assert.deepEqual(
      inboxAgeFailures({ width: 880, ages: { measured: 0, wrapped: [] } }).map((f) => f.check),
      ['measured 0 task ages'],
    );
    assert.deepEqual(
      timeCellFailures({
        scene: 'activity-run',
        width: 760,
        times: { measured: 0, clipped: [] },
      }).map((f) => f.check),
      ['measured 0 time cells'],
    );
  });

  it('still reports a real overlap, wrap or clip next to a measured subject', () => {
    assert.deepEqual(
      inboxAgeFailures({ width: 880, ages: { measured: 4, wrapped: [{ key: 'a' }] } }).map(
        (f) => f.check,
      ),
      ['task age wraps'],
    );
    assert.deepEqual(
      timeCellFailures({
        scene: 'activity-run',
        width: 760,
        times: { measured: 2, clipped: [{ row: 'r1' }] },
      }).map((f) => f.check),
      ['time wider than its column'],
    );
    assert.deepEqual(inboxAgeFailures({ width: 880, ages: { measured: 4, wrapped: [] } }), []);
  });
});

describe('annotationLines', () => {
  it('prints one error annotation per failure with the scene in the title', () => {
    const lines = annotationLines({
      failures: [{ scene: 'inbox', check: 'task age wraps', width: 880 }],
    });
    assert.deepEqual(lines, [
      '::error title=scene measures%3A inbox::task age wraps {"width":880}',
    ]);
  });

  it('escapes percent signs and newlines in the message', () => {
    const [line] = annotationLines({ failures: [{ scene: 'a', check: '100%\nwide' }] });
    assert.ok(line.includes('100%25%0Awide'));
    assert.ok(!line.includes('\n'));
  });

  it('caps the annotations and says how many more there are', () => {
    const failures = Array.from({ length: ANNOTATION_LIMIT + 3 }, (_, index) => ({
      scene: `scene-${index}`,
      check: 'x',
    }));
    const lines = annotationLines({ failures });
    assert.equal(lines.length, ANNOTATION_LIMIT + 1);
    assert.ok(lines.at(-1).includes('3 more failures'));
  });

  it('adds a crash annotation', () => {
    const lines = annotationLines({ failures: [], crash: new Error('Chrome did not open') });
    assert.deepEqual(lines, ['::error title=scene measures crashed::Chrome did not open']);
  });
});

describe('summaryMarkdown', () => {
  it('lists the failing scene ids and the duration', () => {
    const text = summaryMarkdown({ scenes: ['inbox', 'frame'], durationMs: 61_400 });
    assert.equal(
      text,
      'scene measures: failed in inbox, frame\n\nduration: 61s\n\nfailing scenes:\n- inbox\n- frame\n',
    );
  });

  it('says ok with the duration alone', () => {
    assert.equal(
      summaryMarkdown({ scenes: [], durationMs: 2000 }),
      'scene measures: ok\n\nduration: 2s\n',
    );
  });

  it('says crashed with the message', () => {
    assert.equal(
      summaryMarkdown({ scenes: [], crash: new Error('boom'), durationMs: 1000 }),
      'scene measures: crashed\n\nduration: 1s\n\ncrash: boom\n',
    );
  });
});

const PROBE_PARAMS = {
  openMs: 300,
  closeMs: 200,
  bootMs: 500,
  perKind: 3,
  maxTriggers: 60,
  budgetMs: 5000,
};

const ROOMY = { width: 24, height: 24, top: 0, left: 0, right: 24, bottom: 24 };

const buildPage = ({ menus }) => {
  const window = new Window();
  window.HTMLElement.prototype.getBoundingClientRect = () => ROOMY;
  const { document } = window;
  for (const menu of menus) {
    const trigger = document.createElement('button');
    trigger.setAttribute('aria-haspopup', menu.popup ?? 'menu');
    trigger.setAttribute('aria-label', menu.label);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.className = menu.className ?? 'trigger';
    let panel = null;
    const close = () => {
      panel?.remove();
      panel = null;
      trigger.setAttribute('aria-expanded', 'false');
    };
    const show = () => {
      panel = document.createElement('div');
      panel.setAttribute('role', 'menu');
      for (let index = 0; index < menu.items; index += 1) {
        const row = document.createElement('button');
        row.setAttribute('role', 'menuitem');
        panel.append(row);
      }
      document.body.append(panel);
      trigger.setAttribute('aria-expanded', 'true');
    };
    trigger.addEventListener('click', () => {
      if (panel !== null) {
        close();
        return;
      }
      window.setTimeout(show, menu.renderDelayMs ?? 0);
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });
    document.body.append(trigger);
    if (menu.isOpenAtLoad === true) show();
  }
  return window;
};

const PAGE_GLOBALS = ['window', 'document', 'getComputedStyle', 'KeyboardEvent'];

const runInWindow = async ({ window, probe, params }) => {
  const saved = PAGE_GLOBALS.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const key of PAGE_GLOBALS) {
    const value = key === 'window' ? window : key === 'document' ? window.document : window[key];
    Object.defineProperty(globalThis, key, {
      value: typeof value === 'function' ? value.bind(window) : value,
      configurable: true,
      writable: true,
    });
  }
  try {
    return JSON.parse(JSON.stringify((await probe(params)) ?? null));
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor === undefined) {
        delete globalThis[key];
        continue;
      }
      Object.defineProperty(globalThis, key, descriptor);
    }
  }
};

const probePage = async ({ menus, overrides = {} }) => {
  const window = buildPage({ menus });
  const probe = await runInWindow({
    window,
    probe: menuRowsProbe,
    params: { ...PROBE_PARAMS, ...overrides },
  });
  await window.happyDOM.close();
  return probe;
};

describe('menuRowsProbe', () => {
  it('fails a menu trigger that opens to one row', async () => {
    const probe = await probePage({ menus: [{ label: 'Row actions', items: 1 }] });
    const failures = menuRowsFailures({ scene: 'fixture', probe });

    assert.equal(failures.length, 1);
    assert.equal(failures[0].scene, 'fixture');
    assert.deepEqual(failures[0].short, [{ trigger: 'Row actions', isOpen: true, rows: 1 }]);
  });

  it('passes menus of two or more rows', async () => {
    const probe = await probePage({
      menus: [
        { label: 'First', items: 2 },
        { label: 'Second', items: 5 },
      ],
    });

    assert.equal(probe.tested, 2);
    assert.deepEqual(menuRowsFailures({ scene: 'fixture', probe }), []);
  });

  it('waits for a menu that renders after the click', async () => {
    const probe = await probePage({
      menus: [{ label: 'Slow', items: 3, renderDelayMs: 120 }],
    });

    assert.deepEqual(
      probe.results.map(({ trigger, rows }) => [trigger, rows]),
      [['Slow', 3]],
    );
  });

  it('closes each menu before the next trigger, so rows never add up', async () => {
    const probe = await probePage({
      menus: [
        { label: 'Wide', items: 4, className: 'wide' },
        { label: 'Narrow', items: 1, className: 'narrow' },
      ],
    });

    assert.deepEqual(
      probe.results.map(({ trigger, rows }) => [trigger, rows]),
      [
        ['Wide', 4],
        ['Narrow', 1],
      ],
    );
  });

  it('opens a few triggers of a kind, not hundreds', async () => {
    const menus = Array.from({ length: 300 }, (_, index) => ({
      label: `More actions for file-${index}.ts`,
      items: 2,
    }));
    const probe = await probePage({ menus });

    assert.equal(probe.total, 300);
    assert.ok(probe.tested <= 3);
    assert.deepEqual(menuRowsFailures({ scene: 'fixture', probe }), []);
  });

  it('skips triggers that are not menus', async () => {
    const probe = await probePage({
      menus: [
        { label: 'Picker', items: 1, popup: 'dialog' },
        { label: 'Real menu', items: 2 },
      ],
    });

    assert.equal(probe.total, 1);
    assert.deepEqual(
      probe.results.map(({ trigger }) => trigger),
      ['Real menu'],
    );
  });

  it('measures a menu a scene left open instead of toggling it shut', async () => {
    const probe = await probePage({
      menus: [{ label: 'Open at load', items: 2, isOpenAtLoad: true }],
    });

    assert.deepEqual(
      probe.results.map(({ trigger, isOpen, rows }) => [trigger, isOpen, rows]),
      [['Open at load', true, 2]],
    );
  });

  it('fails a trigger that opens no menu at all', async () => {
    const probe = await probePage({ menus: [{ label: 'Dead', items: 0 }] });
    const failures = menuRowsFailures({ scene: 'fixture', probe });

    assert.equal(failures.length, 1);
    assert.equal(failures[0].short[0].rows, 0);
  });

  it('fails loudly when it runs out of time instead of passing a part', async () => {
    const probe = await probePage({
      menus: [{ label: 'Only', items: 2 }],
      overrides: { budgetMs: -1 },
    });
    const failures = menuRowsFailures({ scene: 'fixture', probe });

    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['menu probe ran out of time'],
    );
  });
});

const columnRow = ({ row, model, stack, action }) => ({
  row,
  edges: { model, stack, action },
});

describe('columnDriftFailures', () => {
  it('passes rows whose three columns end on the same edge', () => {
    const rows = [
      columnRow({ row: 'a', model: 700, stack: 790, action: 870 }),
      columnRow({ row: 'b', model: 700.4, stack: 790, action: 870.2 }),
    ];
    assert.deepEqual(columnDriftFailures({ scene: 'fixture', width: 1440, rows }), []);
  });

  it('fails the rows of the 0.23.1 grammar, where Review plan made one row wider', () => {
    const rows = [
      columnRow({ row: 'step-1', model: 700, stack: 790, action: null }),
      columnRow({ row: 'step-2', model: 624, stack: 714, action: 870 }),
    ];
    const failures = columnDriftFailures({ scene: 'fixture', width: 1440, rows });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['model column right edge drifts across rows', 'stack column right edge drifts across rows'],
    );
  });

  it('fails a feed that drew no rows at all', () => {
    assert.equal(columnDriftFailures({ scene: 'fixture', width: 1440, rows: [] }).length, 1);
  });
});

describe('columnEdgesProbe', () => {
  it('reads the right edge of each named column on every row', async () => {
    const window = new Window();
    window.document.body.innerHTML =
      '<div data-row-id="a"><span data-meta-column="model"></span></div>';
    const column = window.document.querySelector('[data-meta-column="model"]');
    column.getBoundingClientRect = () => ({ right: 321 });
    const rows = await runInWindow({
      window,
      probe: columnEdgesProbe,
      params: { names: ['model', 'action'], selector: COLUMN_ROW_SELECTOR },
    });
    assert.deepEqual(rows, [{ row: 'a', edges: { model: 321, action: null } }]);
    await window.happyDOM.close();
  });

  it('reads a run tree row by its test id', async () => {
    const window = new Window();
    window.document.body.innerHTML =
      '<div data-testid="run-tree-row-agent-1"><span data-meta-column="action"></span></div>';
    const column = window.document.querySelector('[data-meta-column="action"]');
    column.getBoundingClientRect = () => ({ right: 640 });
    const rows = await runInWindow({
      window,
      probe: columnEdgesProbe,
      params: { names: ['action'], selector: COLUMN_ROW_SELECTOR },
    });
    assert.deepEqual(rows, [{ row: 'run-tree-row-agent-1', edges: { action: 640 } }]);
    await window.happyDOM.close();
  });
});

const rect = ({ left, top, right, bottom }) => ({ left, top, right, bottom });

const framed = (overrides = {}) => ({
  hasSheet: true,
  sheet: rect({ left: 300, top: 0, right: 1440, bottom: 900 }),
  head: rect({ left: 340, top: 40, right: 1400, bottom: 72 }),
  title: rect({ left: 440, top: 40, right: 600, bottom: 72 }),
  bodyChild: rect({ left: 340, top: 80, right: 1400, bottom: 400 }),
  rail: rect({ left: 0, top: 0, right: 288, bottom: 900 }),
  drawer: null,
  isDrawerInsidePage: false,
  composer: null,
  stage: null,
  detail: rect({ left: 300, top: 40, right: 1440, bottom: 900 }),
  slots: [
    {
      name: 'pane-header',
      isClipped: false,
      ...rect({ left: 340, top: 40, right: 1400, bottom: 72 }),
    },
  ],
  ...overrides,
});

const rulesOf = (measured) =>
  frameFailures({ scene: 'fixture', width: 1440, sidebar: 'pinned', measured }).map(
    (failure) => failure.rule,
  );

describe('frameProbe body edge', () => {
  const bodyLeft = async (html, lefts) => {
    const window = new Window();
    window.document.body.innerHTML = html;
    window.document.getAnimations = () => [];
    for (const [id, left] of Object.entries(lefts)) {
      window.document.getElementById(id).getBoundingClientRect = () => ({
        left,
        right: left + 600,
        top: 0,
        bottom: 100,
        width: 600,
      });
    }
    const measured = await runInWindow({ window, probe: frameProbe, params: null });
    await window.happyDOM.close();
    return measured.bodyChild.left;
  };

  it('adds the gutter of a padded body column', async () => {
    const html =
      '<div data-slot="pane-body"><div id="outer" data-page-column style="padding-left:24px"></div></div>';
    assert.equal(await bodyLeft(html, { outer: 340 }), 364);
  });

  it('reads the content edge inside a zero-padding body column', async () => {
    const html =
      '<div data-slot="pane-body"><div id="outer" data-page-column style="padding-left:0px">' +
      '<div id="inner" data-page-column style="padding-left:24px"></div></div></div>';
    assert.equal(await bodyLeft(html, { outer: 340, inner: 340 }), 364);
  });

  it('falls back to the column edge when a zero-padding column holds no column', async () => {
    const html =
      '<div data-slot="pane-body"><div id="outer" data-page-column style="padding-left:0px"></div></div>';
    assert.equal(await bodyLeft(html, { outer: 340 }), 340);
  });
});

describe('frameFailures', () => {
  it('passes a frame whose head and body share one edge, wherever the title starts', () => {
    assert.deepEqual(rulesOf(framed()), []);
  });

  it('names rule 1 when the head starts left of the body', () => {
    assert.deepEqual(
      rulesOf(framed({ head: rect({ left: 320, top: 40, right: 1400, bottom: 72 }) })),
      ['rule 1'],
    );
  });

  it('aligns the h1 and the body on a page without a back button', () => {
    assert.deepEqual(
      rulesOf(framed({ head: null, title: rect({ left: 340, top: 40, right: 500, bottom: 72 }) })),
      [],
    );
    assert.deepEqual(
      rulesOf(framed({ head: null, title: rect({ left: 344, top: 40, right: 500, bottom: 72 }) })),
      ['rule 1'],
    );
  });

  it('names rule 1 when the h1 is missing, and skips the spread check', () => {
    assert.deepEqual(rulesOf(framed({ title: null })), ['rule 1']);
  });

  it('skips the missing title check for a bare pane scene', () => {
    const measured = framed({ head: null, title: null });
    const rules = frameFailures({
      scene: 'fixture',
      width: 1440,
      sidebar: 'pinned',
      measured,
      isBare: true,
    }).map((failure) => failure.rule);
    assert.deepEqual(rules, []);
  });

  it('names rule 1 once when both the head and the h1 are missing', () => {
    assert.deepEqual(rulesOf(framed({ head: null, title: null })), ['rule 1']);
  });

  it('has nothing to compare when the page has no body column', () => {
    assert.deepEqual(rulesOf(framed({ bodyChild: null })), []);
  });

  it('allows one pixel of drift on rule 1 and fails two', () => {
    const head = (left) => rect({ left, top: 40, right: 1400, bottom: 72 });
    assert.deepEqual(rulesOf(framed({ head: head(341) })), []);
    assert.deepEqual(rulesOf(framed({ head: head(342.5) })), ['rule 1']);
  });

  it('fails a scene with no page container instead of passing silently', () => {
    assert.deepEqual(rulesOf(framed({ hasSheet: false })), ['sheet']);
  });

  it('fails a slot that leaves the sheet sideways, and spares one clipped by a scroller below', () => {
    const wide = {
      name: 'wide',
      isClipped: false,
      ...rect({ left: 340, top: 40, right: 1500, bottom: 72 }),
    };
    const below = {
      name: 'below',
      isClipped: true,
      ...rect({ left: 340, top: 1200, right: 1400, bottom: 1300 }),
    };
    const fallen = {
      name: 'fallen',
      isClipped: false,
      ...rect({ left: 340, top: 1200, right: 1400, bottom: 1300 }),
    };
    assert.deepEqual(rulesOf(framed({ slots: [wide] })), ['slots inside the sheet']);
    assert.deepEqual(rulesOf(framed({ slots: [below] })), []);
    assert.deepEqual(rulesOf(framed({ slots: [fallen] })), ['slots inside the sheet']);
  });

  it('spares a slot scrolled out sideways by a horizontal scroller', () => {
    const scrolled = {
      name: 'scrolled',
      isClipped: false,
      isClippedX: true,
      ...rect({ left: 80, top: 200, right: 230, bottom: 224 }),
    };
    assert.deepEqual(rulesOf(framed({ slots: [scrolled] })), []);
  });

  it('fails a rail that overlaps the page head and spares one that only touches it', () => {
    assert.deepEqual(
      rulesOf(framed({ rail: rect({ left: 0, top: 0, right: 400, bottom: 900 }) })),
      ['rail over head'],
    );
    assert.deepEqual(
      rulesOf(framed({ rail: rect({ left: 0, top: 0, right: 340, bottom: 900 }) })),
      [],
    );
  });

  it('fails a composer that ends below the sheet', () => {
    const composer = (bottom) => rect({ left: 340, top: bottom - 80, right: 1400, bottom });
    assert.deepEqual(rulesOf(framed({ composer: composer(900) })), []);
    assert.deepEqual(rulesOf(framed({ composer: composer(940) })), ['composer']);
  });

  it('fails a drawer hosted inside the page container', () => {
    assert.deepEqual(rulesOf(framed({ isDrawerInsidePage: true })), ['drawer container']);
  });

  it('fails an empty chat stage off the detail centre in x or outside 40 to 52 percent in y', () => {
    const stage = ({ left, top }) => rect({ left, top, right: left + 400, bottom: top + 200 });
    assert.deepEqual(rulesOf(framed({ stage: stage({ left: 670, top: 340 }) })), []);
    assert.deepEqual(rulesOf(framed({ stage: stage({ left: 600, top: 340 }) })), [
      'chat empty stage',
    ]);
    assert.deepEqual(rulesOf(framed({ stage: stage({ left: 670, top: 100 }) })), [
      'chat empty stage',
    ]);
    assert.deepEqual(rulesOf(framed({ stage: stage({ left: 670, top: 520 }) })), [
      'chat empty stage',
    ]);
  });

  it('names the scene, the width and the sidebar in every failure', () => {
    const [failure] = frameFailures({
      scene: 'guide',
      width: 1100,
      sidebar: 'rail',
      measured: framed({ hasSheet: false }),
    });
    assert.deepEqual(
      [failure.scene, failure.width, failure.sidebar, failure.rule],
      ['guide', 1100, 'rail', 'sheet'],
    );
  });
});

describe('the frame probe scene list', () => {
  it('lists each scene once, with the pages that once had no page container', () => {
    const ids = FRAME_SCENES.map((entry) => entry.scene);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.length >= 22 && ids.length <= 34);
    for (const scene of [
      'monitoring-ports',
      'terminal-studio',
      'agent-running-stop',
      'branch-commits',
      'branch-files',
      'branch-open',
    ]) {
      assert.ok(ids.includes(scene), scene);
    }
  });

  it('measures a scene pinned, and on the rail only when it has a rail query', () => {
    assert.deepEqual(
      frameSceneVariants({ entry: { scene: 'a', rail: '&rail=1' } }).map((variant) => variant.url),
      ['a', 'a&rail=1'],
    );
    assert.deepEqual(
      frameSceneVariants({ entry: { scene: 'a', rail: null } }).map((variant) => variant.sidebar),
      ['pinned'],
    );
  });

  it('names a scene missing from scenes.txt, query stripped', () => {
    const entries = [
      { scene: 'known&view=x', rail: null },
      { scene: 'ghost', rail: null },
    ];
    assert.deepEqual(missingFrameScenes({ ids: ['known'], entries }), ['ghost']);
  });

  it('finds every listed scene in scenes.txt', () => {
    const ids = readFileSync(
      new URL('../apps/desktop/src/app/components/MockScene/scenes.txt', import.meta.url),
      'utf8',
    ).split('\n');
    assert.deepEqual(missingFrameScenes({ ids }), []);
  });
});

const chatEdges = ({ left, right }) => ({ left, right });

const alignedChat = () => ({
  header: chatEdges({ left: 911, right: 1620 }),
  title: chatEdges({ left: 911, right: 1174 }),
  remove: chatEdges({ left: 1592, right: 1620 }),
  messages: chatEdges({ left: 911, right: 1620 }),
  copy: chatEdges({ left: 1600, right: 1620 }),
  composer: chatEdges({ left: 911, right: 1620 }),
});

describe('chatMeasureFailures', () => {
  it('passes a room whose header, thread and composer share one column', () => {
    assert.deepEqual(
      chatMeasureFailures({ scene: 'fixture', width: 2000, probe: alignedChat() }),
      [],
    );
  });

  it('fails a room whose thread runs on the wider list column', () => {
    const probe = { ...alignedChat(), messages: chatEdges({ left: 788, right: 1748 }) };
    assert.deepEqual(
      chatMeasureFailures({ scene: 'fixture', width: 2000, probe }).map((failure) => failure.check),
      [
        'chat header, thread and composer start on different left edges',
        'chat header, thread and composer end on different right edges',
      ],
    );
  });

  it('fails a room with no thread or a missing control', () => {
    assert.equal(
      chatMeasureFailures({ scene: 'fixture', width: 1100, probe: null })[0]?.check,
      'no chat room to measure',
    );
    const probe = { ...alignedChat(), remove: null };
    assert.equal(
      chatMeasureFailures({ scene: 'fixture', width: 1100, probe })[0]?.check,
      'chat room is missing remove',
    );
  });
});

describe('headerLineFailures', () => {
  const line = ({ top }) => ({ top, centre: top + 16 });
  const measured = {
    rail: line({ top: 49 }),
    title: line({ top: 65 }),
    tool: line({ top: 49.5 }),
    drawer: line({ top: 49 }),
  };

  it('passes three header rows on one line and the page title 16 lower', () => {
    assert.deepEqual(headerLineFailures({ scene: 'fixture', width: 1440, measured }), []);
  });

  it('fails a drawer header that sits on its own line', () => {
    const drawer = { top: 42, centre: 56 };
    const checks = headerLineFailures({
      scene: 'fixture',
      width: 1100,
      measured: { ...measured, drawer },
    }).map((failure) => failure.check);
    assert.equal(checks.length, 2);
  });

  it('fails a scene that does not show all four rows', () => {
    const failures = headerLineFailures({
      scene: 'fixture',
      width: 1100,
      measured: { ...measured, tool: null },
    });
    assert.deepEqual(failures[0]?.missing, ['tool']);
  });
});

describe('rowStartFailures with a page head beside a rail', () => {
  const column = ({ top, isPageHead }) => ({
    label: 'column',
    first: { label: 'first', top, bottom: top + 32, isPageHead },
    line: [],
    rows: {},
  });
  const checksOf = (columns) =>
    rowStartFailures({
      scene: 'fixture',
      width: 1440,
      measured: { containers: [{ kind: 'split', columns }] },
    }).map((failure) => failure.check);

  it('lets a page title sit lower than the rail row, and still lines the rails up', () => {
    const rail = column({ top: 48, isPageHead: false });
    const title = column({ top: 64, isPageHead: true });

    assert.deepEqual(checksOf([rail, title]), []);
    assert.deepEqual(checksOf([rail, column({ top: 64, isPageHead: false }), title]), [
      'the first row of each column shares a center line',
    ]);
  });
});

describe('titleBandFailures', () => {
  const band = ({ top = 24, block = 32, bottom = 8, isPinned = false } = {}) => ({
    top,
    block,
    bottom,
    isPinned,
  });

  it('passes the 64 band, the 80 band with a meta line and the 40 band under a trail', () => {
    const measured = [band(), band({ block: 48 }), band({ top: 0 })];
    for (const entry of measured) {
      assert.deepEqual(titleBandFailures({ scene: 'fixture', width: 1440, measured: entry }), []);
    }
  });

  it('fails the old 60 and 68 bands and a band no token produces', () => {
    for (const entry of [
      band({ top: 12, bottom: 16 }),
      band({ top: 12, bottom: 24 }),
      band({ top: 4 }),
    ]) {
      const failures = titleBandFailures({ scene: 'fixture', width: 1440, measured: entry });
      assert.equal(failures.length, 1);
    }
  });

  it('holds the pull request header at 116: a 80 band with meta and one 36 tab row', () => {
    const measured = { ...band({ block: 48 }), tabs: [36] };
    assert.deepEqual(titleBandFailures({ scene: 'branch-pr-github', width: 1440, measured }), []);
    const taller = { ...band({ block: 48 }), tabs: [44] };
    const failures = titleBandFailures({
      scene: 'branch-pr-github',
      width: 1440,
      measured: taller,
    });
    assert.deepEqual(
      failures.map((entry) => entry.check),
      ['a tab row is 36 pixels', 'the header is 116 pixels'],
    );
  });

  it('leaves a pinned header to the pinned zone and fails a page with no header', () => {
    assert.deepEqual(
      titleBandFailures({
        scene: 'fixture',
        width: 1440,
        measured: band({ top: 0, bottom: 0, isPinned: true }),
      }),
      [],
    );
    assert.equal(titleBandFailures({ scene: 'fixture', width: 1440, measured: null }).length, 1);
  });

  it('holds the Tasks header at 100: a 64 band and one 36 toolbar', () => {
    const measured = { ...band(), toolbars: [36] };
    assert.deepEqual(titleBandFailures({ scene: 'c12-tasks-all', width: 1440, measured }), []);
    const meta = { ...band({ block: 48 }), toolbars: [36] };
    assert.deepEqual(
      titleBandFailures({ scene: 'c12-tasks-all', width: 1440, measured: meta }).map(
        (entry) => entry.check,
      ),
      ['the header is 100 pixels'],
    );
    const taller = { ...band(), toolbars: [44] };
    assert.deepEqual(
      titleBandFailures({ scene: 'c12-tasks-all', width: 1440, measured: taller }).map(
        (entry) => entry.check,
      ),
      ['a toolbar row is 36 pixels', 'the header is 100 pixels'],
    );
  });

  it('holds the session overview and the artifacts list at 64', () => {
    for (const scene of ['c05-overview-running', 'artifacts-rows']) {
      assert.deepEqual(titleBandFailures({ scene, width: 1440, measured: band() }), []);
      assert.equal(
        titleBandFailures({ scene, width: 1440, measured: { ...band(), toolbars: [36] } }).length,
        1,
      );
    }
  });
});

describe('headHeightFailures', () => {
  const checksOf = (failures) => failures.map((failure) => failure.check);

  it('reads the Lead, the agent, the branch and the Overview head, short title or long, at three widths', () => {
    assert.deepEqual(
      HEAD_HEIGHT_SCENES.map(({ scene, height }) => `${scene} ${height}`),
      [
        'run-page-plan 104',
        'run-page-plan-light 104',
        'run-head-lead-1200 104',
        'run-head-lead-800 104',
        'run-head-lead-420 104',
        'run-head-agent-1200 104',
        'run-head-agent-800 104',
        'run-head-agent-420 104',
        'run-head-long-1200 104',
        'run-head-long-800 104',
        'run-head-long-420 104',
        'session-head-branch 144',
        'session-head-branch-light 144',
        'session-head-overview 104',
        'session-head-overview-light 104',
      ],
    );
  });

  it('passes a head of the right height with its text centred', () => {
    assert.deepEqual(
      headHeightFailures({
        scene: 'fixture',
        height: 100,
        measured: { height: 100.4, offCentre: 0.5, edgeDrift: 0 },
      }),
      [],
    );
  });

  it('fails a tall head, a head off the content edge, a text off centre and a missing head', () => {
    assert.deepEqual(
      checksOf(
        headHeightFailures({
          scene: 'fixture',
          height: 100,
          measured: { height: 168, offCentre: 4, edgeDrift: 40 },
        }),
      ),
      [
        'the session head and its band are 100 pixels tall',
        "the head shares the left edge of the page's content",
        'the text of each head row sits on the centre of its row',
      ],
    );
    assert.deepEqual(
      checksOf(headHeightFailures({ scene: 'fixture', height: 96, measured: null })),
      ['the session head is on screen'],
    );
  });

  it('fails a head that drops its facts out of order and a pane wider than the window', () => {
    const measured = {
      height: 60,
      offCentre: 0,
      edgeDrift: 0,
      lostFacts: [],
      droppedFacts: ['clock'],
      paneOverflow: 24,
    };
    assert.deepEqual(
      checksOf(headHeightFailures({ scene: 'fixture', height: 60, dropped: ['place'], measured })),
      [
        'the head drops the place first, then the clock, then the provider',
        'the pane stays inside the window',
      ],
    );
    assert.deepEqual(
      headHeightFailures({
        scene: 'fixture',
        height: 60,
        dropped: ['clock'],
        measured: { ...measured, paneOverflow: 0 },
      }),
      [],
    );
  });

  it('fails a head that drops its state or its model', () => {
    const measured = {
      height: 60,
      offCentre: 0,
      edgeDrift: 0,
      lostFacts: ['[data-head-model]'],
    };
    assert.deepEqual(
      checksOf(headHeightFailures({ scene: 'fixture', height: 60, hasFacts: true, measured })),
      ['the head says the state and the model at every width'],
    );
    assert.deepEqual(headHeightFailures({ scene: 'fixture', height: 60, measured }), []);
  });
});

describe('runGraphFailures', () => {
  const graph = (over = {}) => ({
    title: 472,
    left: 472,
    right: 1192,
    width: 720,
    line: 486,
    marks: [
      { id: 'request:0', center: 486 },
      { id: 'request:1', center: 486.5 },
    ],
    rowRight: 1192,
    ...over,
  });
  const checksOf = (measured) =>
    runGraphFailures({ scene: 'fixture', width: 1440, measured }).map(({ check }) => check);

  it('passes when the agents share the column of the chat and every mark is on the line', () => {
    assert.deepEqual(checksOf(graph()), []);
  });

  it('fails a wider column, another left edge and a mark that floats away', () => {
    assert.deepEqual(checksOf(graph({ left: 352, right: 1312, width: 960 })), [
      'the agents start on the left edge of the title',
      'the agents keep the 720 pixels of the chat',
    ]);
    assert.deepEqual(checksOf(graph({ marks: [{ id: 'request:0', center: 500 }] })), [
      'every mark sits on the line',
    ]);
    assert.equal(checksOf(null).length, 1);
  });
});

describe('pageColumnFailures', () => {
  const column = ({
    left = 216,
    width = 1008,
    paneLeft = 0,
    paneRight = 1440,
    gutter = 24,
    title = left + gutter,
  } = {}) => ({
    left,
    right: left + width,
    width,
    paneLeft,
    paneRight,
    gutter,
    title,
  });

  it('passes a 960 reading column centred with its title on the column edge', () => {
    for (const kind of ['reading']) {
      assert.deepEqual(
        pageColumnFailures({ scene: 'fixture', width: 1440, kind, measured: column() }),
        [],
      );
    }
  });

  it('fails the 860 column flush left that the session overview had', () => {
    const flush = column({ left: 0, width: 884, gutter: 24 });
    const failures = pageColumnFailures({
      scene: 'fixture',
      width: 1440,
      kind: 'reading',
      measured: flush,
    });
    assert.deepEqual(
      failures.map((entry) => entry.check),
      ['a reading column is centred in its pane'],
    );
  });

  it('fails a column wider than the 960 frame and a title off the column edge', () => {
    const wide = column({ left: 100, width: 1140, title: 150 });
    assert.deepEqual(
      pageColumnFailures({ scene: 'fixture', width: 1440, kind: 'reading', measured: wide }).map(
        (entry) => entry.check,
      ),
      [
        "the title's left edge is the column's left edge",
        'a reading column is at most 1008 pixels',
        'a reading column is centred in its pane',
      ],
    );
  });

  it('lets a full-width page fill its pane with the 24 gutter and nothing narrower', () => {
    const full = column({ left: 0, width: 1440 });
    assert.deepEqual(
      pageColumnFailures({ scene: 'board', width: 1440, kind: 'full', measured: full }),
      [],
    );
    const narrow = pageColumnFailures({
      scene: 'board',
      width: 1440,
      kind: 'full',
      measured: column(),
    });
    assert.deepEqual(
      narrow.map((entry) => entry.check),
      ['a full-width page fills the pane'],
    );
  });

  it('fails a page with no column or no title', () => {
    assert.equal(
      pageColumnFailures({ scene: 'fixture', width: 1440, kind: 'reading', measured: null }).length,
      1,
    );
  });
});

describe('frostFailures', () => {
  const read = ({ inset = 32, scrollTop = 360, hasContentUnder = true } = {}) => ({
    inset,
    scrollTop,
    isHeaderHidden: true,
    hasContentUnder,
  });

  it('passes a reader whose text runs under the pinned row after a wheel', () => {
    assert.deepEqual(frostFailures({ scene: 'fixture', width: 1440, measured: read() }), []);
  });

  it('fails a reader cut at the pinned row, a wheel that never scrolled and a missing reader', () => {
    const cut = frostFailures({
      scene: 'fixture',
      width: 1440,
      measured: read({ hasContentUnder: false }),
    });
    assert.equal(cut.length, 1);
    assert.equal(cut[0]?.inset, 32);
    assert.equal(
      frostFailures({ scene: 'fixture', width: 1440, measured: read({ scrollTop: 0 }) }).length,
      1,
    );
    assert.equal(frostFailures({ scene: 'fixture', width: 1440, measured: null }).length, 1);
  });

  it('leaves a region with no pinned row alone', () => {
    assert.deepEqual(
      frostFailures({
        scene: 'fixture',
        width: 1440,
        measured: read({ inset: 0, hasContentUnder: false }),
      }),
      [],
    );
  });
});

describe('toolSignalFailures', () => {
  const measured = {
    rail: { left: 980, right: 1024, top: 0, bottom: 400 },
    tools: [
      {
        name: 'Terminal',
        signal: { left: 1004, right: 1018, top: 12, bottom: 26 },
        caption: { left: 990, right: 1014, top: 52, bottom: 64 },
        glyph: { left: 994, right: 1010, top: 22, bottom: 38 },
        glyphText: '',
      },
      { name: 'Browser', signal: null, caption: null, glyph: null, glyphText: '' },
    ],
  };

  it('passes a dot on the glyph corner, above the label and inside the rail', () => {
    assert.deepEqual(toolSignalFailures({ scene: 'fixture', width: 1024, measured }), []);
  });

  it('fails a dot over the label, past the rail edge and off the glyph corner', () => {
    const [tool] = measured.tools;
    const checks = toolSignalFailures({
      scene: 'fixture',
      width: 1024,
      measured: {
        ...measured,
        tools: [{ ...tool, signal: { left: 990, right: 1030, top: 44, bottom: 58 } }],
      },
    }).map((failure) => failure.check);
    assert.deepEqual(checks, [
      'the signal dot never covers the tool label',
      'the signal dot stays inside the rail',
      'the signal dot sits on the top end corner of the glyph',
    ]);
  });

  it('fails a number drawn on a tool', () => {
    const [terminal, browser] = measured.tools;
    const checks = toolSignalFailures({
      scene: 'fixture',
      width: 1024,
      measured: { ...measured, tools: [terminal, { ...browser, glyphText: '9+' }] },
    }).map((failure) => failure.check);
    assert.deepEqual(checks, ['the Tools rail draws no number']);
  });

  it('fails a scene without the rail or without a dot', () => {
    assert.equal(
      toolSignalFailures({ scene: 'fixture', width: 1024, measured: null })[0]?.check,
      'the scene shows the Tools rail',
    );
    assert.equal(
      toolSignalFailures({
        scene: 'fixture',
        width: 1024,
        measured: { ...measured, tools: [measured.tools[1]] },
      })[0]?.check,
      'the Tools rail shows a signal dot',
    );
  });
});

describe('readingHoldFailures', () => {
  it('passes a reading that stays put when a setting opens and closes', () => {
    const measured = { isReadable: true, opened: 0.2, closed: 0 };
    assert.deepEqual(readingHoldFailures({ scene: 'fixture', width: 1100, measured }), []);
  });

  it('fails a reading that moved on open and one that did not come back', () => {
    const measured = { isReadable: true, opened: 48, closed: -48 };
    const checks = readingHoldFailures({ scene: 'fixture', width: 1100, measured }).map(
      (failure) => failure.check,
    );
    assert.deepEqual(checks, [
      'opening a setting does not move the text being read',
      'closing a setting puts the text being read back',
    ]);
  });

  it('fails a scene with nothing to read or no setting word', () => {
    for (const measured of [null, { isReadable: false }]) {
      assert.equal(
        readingHoldFailures({ scene: 'fixture', width: 1100, measured })[0]?.check,
        'the agent page has a transcript to read and a setting word',
      );
    }
  });
});

const lightboxEntry = LAYER_SCENES.find((entry) => entry.scene === 'image-lightbox');

const onTop = ({ focusables = 2 } = {}) => ({
  rect: { left: 0, top: 0, width: 1100, height: 1000 },
  isHit: true,
  hitTag: 'img',
  focusables,
  backdrop: { x: 4, y: 4 },
  scrollers: [],
});

const stayed = { isInside: true, tag: 'button', name: 'Close' };

describe('the layer probe scene list', () => {
  it('covers the drawer, the notifications popover, the palette and the lightbox', () => {
    assert.deepEqual(
      LAYER_SCENES.map((entry) => entry.label),
      ['drawer over the page', 'notifications popover', 'command palette', 'image lightbox'],
    );
  });

  it('finds every listed scene in scenes.txt', () => {
    const ids = readFileSync(
      new URL('../apps/desktop/src/app/components/MockScene/scenes.txt', import.meta.url),
      'utf8',
    ).split('\n');
    assert.deepEqual(
      LAYER_SCENES.map((entry) => entry.scene.split('&')[0]).filter((id) => !ids.includes(id)),
      [],
    );
  });
});

describe('layerScrollMoves', () => {
  it('names each scroller whose top changed', () => {
    assert.deepEqual(
      layerScrollMoves({
        before: [
          { index: -1, top: 0 },
          { index: 4, top: 30 },
        ],
        after: [
          { index: -1, top: 0 },
          { index: 4, top: 630 },
        ],
      }),
      [{ index: 4, from: 30, to: 630 }],
    );
  });

  it('ignores a scroller that did not move or was not there before', () => {
    assert.deepEqual(
      layerScrollMoves({
        before: [{ index: 2, top: 10 }],
        after: [
          { index: 2, top: 10 },
          { index: 9, top: 50 },
        ],
      }),
      [],
    );
  });
});

describe('layerFailures', () => {
  it('passes a layer on top, with Tab kept inside and nothing scrolled behind', () => {
    assert.deepEqual(
      layerFailures({
        entry: lightboxEntry,
        measured: { layer: onTop(), tabs: [stayed, stayed, stayed], moves: [] },
      }),
      [],
    );
  });

  it('fails a layer that is not on screen', () => {
    assert.deepEqual(
      layerFailures({
        entry: lightboxEntry,
        measured: { layer: null, tabs: [], moves: [] },
      }).map((failure) => failure.check),
      ['the image lightbox is on screen'],
    );
  });

  it('fails when something else is on top at the centre of the layer', () => {
    const [failure] = layerFailures({
      entry: lightboxEntry,
      measured: { layer: { ...onTop(), isHit: false, hitTag: 'main' }, tabs: [stayed], moves: [] },
    });
    assert.equal(failure.check, 'the image lightbox is the topmost thing at its centre');
    assert.equal(failure.hit, 'main');
  });

  it('fails when Tab reaches the page, naming the press', () => {
    const [failure] = layerFailures({
      entry: lightboxEntry,
      measured: {
        layer: onTop(),
        tabs: [stayed, { isInside: false, tag: 'button', name: 'Open preview' }],
        moves: [],
      },
    });
    assert.equal(failure.check, 'Tab stays inside the image lightbox');
    assert.equal(failure.press, 2);
  });

  it('fails a modal layer with nothing to focus', () => {
    assert.deepEqual(
      layerFailures({
        entry: lightboxEntry,
        measured: { layer: onTop({ focusables: 0 }), tabs: [], moves: [] },
      }).map((failure) => failure.check),
      ['the image lightbox holds something to focus'],
    );
  });

  it('fails when a wheel on the backdrop scrolls the page behind', () => {
    const [failure] = layerFailures({
      entry: lightboxEntry,
      measured: {
        layer: onTop(),
        tabs: [stayed],
        moves: [{ index: -1, from: 0, to: 600 }],
      },
    });
    assert.equal(failure.check, 'a wheel on the image lightbox backdrop scrolls nothing behind it');
  });

  it('does not hold a popover to Tab containment or the wheel rule', () => {
    const popover = LAYER_SCENES.find((entry) => entry.scene.startsWith('notifications'));
    assert.deepEqual(
      layerFailures({
        entry: popover,
        measured: {
          layer: onTop({ focusables: 0 }),
          tabs: [{ isInside: false, tag: 'button', name: 'Bell' }],
          moves: [{ index: -1, from: 0, to: 600 }],
        },
      }),
      [],
    );
  });
});

describe('terminalFootFailures', () => {
  const paneOf = (width) => ({
    width,
    foot: { left: 0, right: width, top: 100, bottom: 124 },
    folder: { left: 8, right: width - 70, top: 100, bottom: 124 },
    run: { left: width - 62, right: width - 8, top: 100, bottom: 124 },
    headFolders: 0,
  });
  const panes = [320, 420, 800].map(paneOf);
  const checksOf = (measured) =>
    terminalFootFailures({ scene: 'fixture', panes: measured }).map(
      ({ width, check }) => `${width}: ${check}`,
    );

  it('passes a folder that ends before Run at every width', () => {
    assert.deepEqual(checksOf(panes), []);
  });

  it('fails a folder that runs over Run', () => {
    const [narrow, ...rest] = panes;
    const over = { ...narrow, folder: { ...narrow.folder, right: 300 } };
    assert.deepEqual(checksOf([over, ...rest]), [
      '320: the folder of the terminal ends before Run',
    ]);
  });

  it('fails a head that still names the folder, a missing foot and a missing width', () => {
    const [narrow, middle] = panes;
    assert.deepEqual(
      checksOf([
        { ...narrow, headFolders: 1 },
        { ...middle, foot: null },
      ]),
      [
        '800: no terminal to measure',
        '320: the terminal head names no folder',
        '420: the terminal foot holds the folder and Run',
      ],
    );
  });
});

describe('listGridFitFailures', () => {
  const grid = {
    label: 'Runs',
    right: 648,
    rows: [
      { label: 'Fix flaky tests', right: 640 },
      { label: 'Write the docs', right: 648 },
    ],
  };

  it('passes rows that end inside their list', () => {
    assert.deepEqual(listGridFitFailures({ scene: 'fixture', width: 1024, grids: [grid] }), []);
  });

  it('fails a row whose last cell runs past the list edge', () => {
    const failures = listGridFitFailures({
      scene: 'fixture',
      width: 1024,
      grids: [{ ...grid, rows: [...grid.rows, { label: 'Archived', right: 676 }] }],
    });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['a row of the Runs list runs past its right edge'],
    );
    assert.deepEqual(failures[0]?.rows, [{ row: 'Archived', right: 676 }]);
  });

  it('fails a row or cell whose content is wider than its box, though every edge is inside', () => {
    const failures = listGridFitFailures({
      scene: 'fixture',
      width: 1024,
      grids: [{ ...grid, rows: [...grid.rows, { label: 'Origin', right: 640, overflow: 12 }] }],
    });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['a row or cell of the Runs list holds content wider than itself'],
    );
    assert.deepEqual(failures[0]?.rows, [{ row: 'Origin', overflow: 12 }]);
  });

  it('allows a sub-pixel overflow within the tolerance', () => {
    const rows = [{ label: 'Fix flaky tests', right: 640, overflow: 0.4 }];
    assert.deepEqual(
      listGridFitFailures({ scene: 'fixture', width: 1024, grids: [{ ...grid, rows }] }),
      [],
    );
  });

  it('fails a scene with no list to measure', () => {
    assert.deepEqual(
      listGridFitFailures({ scene: 'fixture', width: 1024, grids: [] }).map(
        (failure) => failure.check,
      ),
      ['no list grid to measure'],
    );
  });
});

describe('modelsGridFailures', () => {
  const TEMPLATE = '135px 202.5px 180px 67.5px 75px 15px';
  const rows = [
    { label: 'Auto agent', template: TEMPLATE, right: 1240, edge: 1256, overflow: 0 },
    { label: 'New chats', template: TEMPLATE, right: 1180, edge: 1256, overflow: 0 },
  ];

  it('passes rows on one template that end inside their band', () => {
    assert.deepEqual(
      modelsGridFailures({ scene: 'fixture', width: 1280, rows, pageOverflow: 0 }),
      [],
    );
  });

  it('fails a row on a template of its own', () => {
    const drifted = [...rows, { ...rows[0], label: 'Scout', template: '128px 1fr' }];
    assert.deepEqual(
      modelsGridFailures({ scene: 'fixture', width: 1280, rows: drifted, pageOverflow: 0 }).map(
        (failure) => failure.check,
      ),
      ['model rows sit on different column templates'],
    );
  });

  it('fails a row past its band and a page that scrolls sideways', () => {
    const over = [...rows, { ...rows[0], label: 'Planner', right: 1290 }];
    const failures = modelsGridFailures({
      scene: 'fixture',
      width: 960,
      rows: over,
      pageOverflow: 24,
    });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['a model row runs past its band', 'the page scrolls sideways'],
    );
    assert.deepEqual(failures[0]?.rows, [{ row: 'Planner', right: 1290, edge: 1256 }]);
  });

  it('fails a scene with no model rows', () => {
    assert.deepEqual(
      modelsGridFailures({ scene: 'fixture', width: 960, rows: [], pageOverflow: 0 }).map(
        (failure) => failure.check,
      ),
      ['no model rows to measure'],
    );
  });
});

describe('rowAlignFailures', () => {
  const aligned = {
    needs: { count: 3, left: 48, gaps: [4] },
    waiting: { count: 2, left: 48.4, gaps: [4] },
    frame: { width: 680, bottom: 700, lastRowBottom: 640, neighbours: 0 },
  };
  const run = (measured) => rowAlignFailures({ scene: 'fixture', width: 1024, measured });

  it('fails a frame that cuts off the last Waiting for you row', () => {
    const failures = run({ ...aligned, frame: { ...aligned.frame, lastRowBottom: 760 } });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['the frame cuts off the last Waiting for you row'],
    );
  });

  it('fails a frame that shows a neighbour card', () => {
    assert.deepEqual(
      run({ ...aligned, frame: { ...aligned.frame, neighbours: 2 } }).map(
        (failure) => failure.check,
      ),
      ['the frame shows a card next to Needs you and Waiting for you'],
    );
  });

  it('fails a scene with no frame around the sections', () => {
    assert.deepEqual(
      run({ ...aligned, frame: { ...aligned.frame, width: null, lastRowBottom: null } }).map(
        (failure) => failure.check,
      ),
      ['no data-shot frame around the two sections'],
    );
  });

  it('passes icons on the same left edge and the same row gap', () => {
    assert.deepEqual(run(aligned), []);
  });

  it('fails a Needs you icon indented past the Waiting for you icon', () => {
    const failures = run({ ...aligned, needs: { ...aligned.needs, left: 96 } });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['the icon of a Needs you row does not line up with the icon of a Waiting for you row'],
    );
    assert.equal(failures[0]?.needsLeft, 96);
    assert.equal(failures[0]?.waitingLeft, 48.4);
  });

  it('fails a row gap that differs between the two sections', () => {
    const failures = run({ ...aligned, needs: { ...aligned.needs, gaps: [8] } });
    assert.deepEqual(
      failures.map((failure) => failure.check),
      ['the row gap of Needs you differs from the row gap of Waiting for you'],
    );
  });

  it('allows a sub-pixel difference within the tolerance', () => {
    assert.deepEqual(
      run({ ...aligned, waiting: { ...aligned.waiting, left: 48.9, gaps: [4.6] } }),
      [],
    );
  });

  it('fails a scene with a section that has no row', () => {
    assert.deepEqual(
      run({ ...aligned, waiting: { count: 0, left: null, gaps: [] } }).map(
        (failure) => failure.check,
      ),
      ['no Needs you row and Waiting for you row to compare'],
    );
  });

  it('fails a section with no two rows to measure a gap between', () => {
    assert.deepEqual(
      run({ ...aligned, needs: { ...aligned.needs, gaps: [] } }).map((failure) => failure.check),
      ['a section has no two rows to measure a gap between'],
    );
  });
});

describe('rowAlignProbe', () => {
  const box = ({ top, bottom, left = 48 }) => ({ top, bottom, left, width: 600 });
  const rowOf = ({ top, bottom, isChild = false, section = 'needs-you' }) => ({
    getBoundingClientRect: () => box({ top, bottom }),
    querySelector: () => ({ getBoundingClientRect: () => box({ top, bottom }) }),
    closest: (selector) => {
      if (selector === '[data-live-child]') {
        return isChild ? {} : null;
      }
      return section;
    },
  });

  const probeWith = ({ waiting }) => {
    const previous = globalThis.document;
    globalThis.document = {
      querySelector: () => null,
      querySelectorAll: (selector) => {
        if (selector === '[data-running-rows] [data-live-row]') {
          return waiting;
        }
        return [];
      },
    };
    try {
      return rowAlignProbe();
    } finally {
      globalThis.document = previous;
    }
  };

  it('measures the gap between the two Waiting for you rows, not their child rows', () => {
    const measured = probeWith({
      waiting: [
        rowOf({ top: 0, bottom: 36 }),
        rowOf({ top: 40, bottom: 76 }),
        rowOf({ top: 76, bottom: 104, isChild: true }),
        rowOf({ top: 104, bottom: 132, isChild: true }),
      ],
    });
    assert.deepEqual(measured.waiting.gaps, [4]);
    assert.equal(measured.waiting.count, 2);
  });
});

describe('releaseImageShapeFailures', () => {
  const measured = ({ shown, frameHeight, src = 'after' }) => ({
    src,
    natural: { width: 1360, height: 568 },
    image: { left: 0, top: 0, right: shown.width, bottom: shown.height, ...shown },
    frame: { left: 0, top: 0, right: 976, bottom: frameHeight, height: frameHeight },
  });
  const fitted = { width: 960, height: 400.9 };
  const wideCase = {
    label: 'wide',
    after: measured({ shown: fitted, frameHeight: 420 }),
    afterPress: measured({ shown: fitted, frameHeight: 420, src: 'before' }),
  };
  const checksOf = (cases) =>
    releaseImageShapeFailures({ scene: 'fixture', width: 1024, cases }).map(
      (failure) => failure.check,
    );

  it('passes a picture shown whole inside a frame that keeps its height', () => {
    assert.deepEqual(checksOf([wideCase]), []);
  });

  it('fails a picture stretched out of its aspect ratio', () => {
    const stretched = measured({ shown: { width: 960, height: 600 }, frameHeight: 420 });
    assert.deepEqual(checksOf([{ ...wideCase, after: stretched }]), [
      'the picture keeps its natural aspect ratio',
      'the picture sits inside its frame',
      'the picture is never taller than 480px',
    ]);
  });

  it('fails a picture cropped by a frame narrower than it', () => {
    const wide = { width: 1000, height: 417.65 };
    const cases = [{ ...wideCase, after: measured({ shown: wide, frameHeight: 420 }) }];
    assert.deepEqual(checksOf(cases), [
      'the picture sits inside its frame',
      'the picture is never wider than its frame',
    ]);
  });

  it('fails a frame whose height changes when Before is pressed', () => {
    const jumped = measured({ shown: fitted, frameHeight: 560, src: 'before' });
    assert.deepEqual(checksOf([{ ...wideCase, afterPress: jumped }]), [
      'the frame keeps its height when Before is pressed',
    ]);
  });

  it('fails when Before is pressed and the same picture stays', () => {
    const same = { ...wideCase.afterPress, src: 'after' };
    assert.deepEqual(checksOf([{ ...wideCase, afterPress: same }]), [
      'pressing Before shows the before picture',
    ]);
  });

  it('fails a scene with no picture to measure', () => {
    assert.deepEqual(checksOf([]), ['no release picture to measure']);
    assert.deepEqual(checksOf([{ label: 'wide', after: null, afterPress: null }]), [
      'a picture is shown inside its frame',
    ]);
  });
});

describe('runTailFitFailures', () => {
  const rect = (top, bottom) => ({ top, bottom, left: 24, right: 656 });
  const measured = {
    frame: { ...rect(0, 755), width: 680 },
    card: rect(244, 464),
    cardContent: { scrollHeight: 220, clientHeight: 220 },
    lastChildBottom: 450,
    clippers: [],
    tails: [{ text: 'Paused at the $5 limit for this session.', ...rect(560, 590) }],
    hasComposer: true,
    hasChecklist: true,
    hasSidebar: false,
  };
  const checksOf = (override) =>
    runTailFitFailures({
      scene: 'fixture',
      width: 1024,
      measured: { ...measured, ...override },
    }).map((failure) => failure.check);

  it('passes a card that shows whole beside its stop line and composer', () => {
    assert.deepEqual(checksOf({}), []);
  });

  it('fails a card cut off by a scroll container that ends above its bottom', () => {
    assert.deepEqual(
      checksOf({
        card: rect(628, 868),
        clippers: [{ name: 'mask-fade-y overflow-y-auto', ...rect(0, 701) }],
        frame: { ...rect(0, 900), width: 680 },
      }),
      ['no container clips the question card'],
    );
  });

  it('fails a card whose content is taller than the card', () => {
    assert.deepEqual(
      checksOf({ cardContent: { scrollHeight: 260, clientHeight: 220 }, lastChildBottom: 500 }),
      ['the question card holds all its content', 'the last line of the card sits inside the card'],
    );
  });

  it('fails a frame without the stop line or the composer', () => {
    assert.deepEqual(
      checksOf({
        tails: [],
        hasComposer: false,
      }),
      ['the stop line shows with the questions', 'the frame holds the composer'],
    );
  });

  it('fails a frame that holds the sidebar', () => {
    assert.deepEqual(checksOf({ hasSidebar: true }), [
      'the frame holds the run tail without the sidebar',
    ]);
  });

  it('fails a scene with no question card', () => {
    assert.deepEqual(
      runTailFitFailures({ scene: 'fixture', width: 1024, measured: null }).map(
        (failure) => failure.check,
      ),
      ['the run tail shows a question card inside a data-shot frame'],
    );
  });
});

describe('questionCardFailures', () => {
  const card = {
    name: 'pager',
    hasControls: true,
    titleLines: 1,
    baselineDelta: 0.2,
    pagerDelta: 0,
    dotDelta: 0.3,
    edgeDelta: 0,
    emptyBoxes: [],
    overflow: 0,
  };
  const checksOf = (override) =>
    questionCardFailures({
      scene: 'fixture',
      width: 360,
      measured: [{ ...card, ...override }],
    }).map((failure) => failure.check);

  it('passes a card whose Blocking, question and pager share one row', () => {
    assert.deepEqual(checksOf({}), []);
  });

  it('fails a baseline, a pager top and a dot that drift', () => {
    assert.deepEqual(checksOf({ baselineDelta: 3, pagerDelta: 9, dotDelta: 2 }), [
      'Blocking and the pager count share a baseline',
      'Blocking and the pager share one centre line',
      'the dot is centred on Blocking',
    ]);
  });

  it('fails an empty box above the question and a header off the card edge', () => {
    assert.deepEqual(checksOf({ emptyBoxes: [{ tag: 'div', height: 24 }], edgeDelta: 40 }), [
      'the question starts on the card edge',
      'no empty box above the question',
    ]);
  });

  it('fails a card that overflows on the right', () => {
    assert.deepEqual(checksOf({ overflow: 2 }), ['nothing leaves the card on the right']);
  });

  it('fails a scene with no card', () => {
    assert.deepEqual(
      questionCardFailures({ scene: 'fixture', width: 360, measured: [] }).map(
        (failure) => failure.check,
      ),
      ['the scene shows question cards'],
    );
  });
});

describe('rowStartFailures', () => {
  const column = ({ top = 41, bottom = 81, line, rows = {} } = {}) => ({
    label: 'col',
    first: { label: 'first', top, bottom },
    line: line ?? [{ label: 'first', center: (top + bottom) / 2 }],
    rows,
  });
  const failuresOf = (columns) =>
    rowStartFailures({
      scene: 'fixture',
      width: 1440,
      measured: { containers: [{ kind: 'split', columns }] },
    }).map((failure) => failure.check);

  it('passes two columns whose first rows share a center line', () => {
    assert.deepEqual(failuresOf([column(), column({ top: 53, bottom: 69 })]), []);
  });

  it('fails the terminal drift of a toggle and a tab strip', () => {
    assert.deepEqual(
      failuresOf([column({ top: 53, bottom: 81 }), column({ top: 53, bottom: 69 })]),
      ['the first row of each column shares a center line'],
    );
  });

  it('fails a toolbar whose controls sit on two center lines', () => {
    const skewed = column({
      line: [
        { label: 'folder', center: 61 },
        { label: 'Dock', center: 66 },
      ],
    });
    assert.deepEqual(failuresOf([skewed]), ['the controls of a toolbar row share a center line']);
  });

  it('fails a grid row with a different top in the two columns', () => {
    assert.deepEqual(
      failuresOf([
        column({ rows: { 2: { top: 81, bottom: 121 } } }),
        column({ rows: { 2: { top: 85, bottom: 121 } } }),
      ]),
      ['grid row 2 has the same top and bottom in every column'],
    );
  });

  it('fails a list heading that starts off the title row edge, as the Runs groups did', () => {
    const measuredWith = (edges) => ({
      containers: [{ kind: 'page', columns: [column()] }],
      edges,
    });
    const checksOf = (edges) =>
      rowStartFailures({ scene: 'artifacts-rows', width: 1440, measured: measuredWith(edges) }).map(
        (failure) => failure.check,
      );
    assert.deepEqual(checksOf([{ label: 'Running', left: 360, head: 360 }]), []);
    assert.deepEqual(checksOf([{ label: 'Running', left: 372, head: 360 }]), [
      'every list heading starts on the left edge of the title row above it',
    ]);
  });

  it('fails a scene with no page', () => {
    assert.deepEqual(
      rowStartFailures({ scene: 'fixture', width: 1440, measured: { containers: [] } }).map(
        (failure) => failure.check,
      ),
      ['a page with columns is on screen'],
    );
  });

  describe('the frame check', () => {
    const FRAME_CHECK =
      'the sidebar first row and the page first row share one top and one center line';
    const frameOf = ({ sidebar, page }) => ({
      sidebar: { label: 'New session', ...sidebar },
      page: { label: 'Board', ...page },
    });
    const checksOf = (frame) =>
      rowStartFailures({
        scene: 'fixture',
        width: 1440,
        measured: { containers: [{ kind: 'page', columns: [column()] }], frame },
      }).map((failure) => failure.check);

    it('passes a sidebar row and a page row on one line', () => {
      assert.deepEqual(
        checksOf(frameOf({ sidebar: { top: 47, bottom: 75 }, page: { top: 47, bottom: 75 } })),
        [],
      );
    });

    it('passes a shorter page row centered on the sidebar row', () => {
      assert.deepEqual(
        checksOf(frameOf({ sidebar: { top: 47, bottom: 75 }, page: { top: 51, bottom: 71 } })),
        [],
      );
    });

    it('fails the settings drift of a sidebar row 3px above the search row', () => {
      assert.deepEqual(
        checksOf(frameOf({ sidebar: { top: 40, bottom: 68 }, page: { top: 43, bottom: 71 } })),
        [FRAME_CHECK],
      );
    });

    it('fails a session title 7px under the sidebar row', () => {
      assert.deepEqual(
        checksOf(frameOf({ sidebar: { top: 40, bottom: 68 }, page: { top: 47, bottom: 75 } })),
        [FRAME_CHECK],
      );
    });

    it('fails a 2px drift at 1px and passes it at the tolerance it is given', () => {
      assert.deepEqual(
        frameRowFailures({
          scene: 'fixture',
          width: 1440,
          frame: frameOf({ sidebar: { top: 47, bottom: 75 }, page: { top: 49, bottom: 77 } }),
          tolerance: 2,
        }).length,
        0,
      );
      assert.deepEqual(
        checksOf(frameOf({ sidebar: { top: 47, bottom: 75 }, page: { top: 49, bottom: 77 } })),
        [FRAME_CHECK],
      );
    });

    it('skips a scene without the app sidebar', () => {
      assert.deepEqual(checksOf(null), []);
    });

    it('reports the frame drift even when no page column is measured', () => {
      assert.deepEqual(
        rowStartFailures({
          scene: 'fixture',
          width: 1440,
          measured: {
            containers: [],
            frame: frameOf({ sidebar: { top: 40, bottom: 68 }, page: { top: 47, bottom: 75 } }),
          },
        }).map((failure) => failure.check),
        [FRAME_CHECK, 'a page with columns is on screen'],
      );
    });
  });

  describe('the sidebar trailing mark column', () => {
    const markOf = ({ label, centerX = 216, centerY = 95, rowCenterY = 95, size = 16 }) => ({
      label,
      width: size,
      height: size,
      centerX,
      centerY,
      rowCenterY,
    });
    const checksOf = (marks) =>
      sidebarMarkFailures({ scene: 'fixture', width: 1440, marks }).map((failure) => failure.check);

    it('passes doors and session rows on one 16px box, one center x, each on its row line', () => {
      assert.deepEqual(
        checksOf([
          markOf({ label: 'Board' }),
          markOf({ label: 'Chat', centerY: 191, rowCenterY: 191 }),
          markOf({ label: 'Tune the rate limiter', centerY: 359, rowCenterY: 359 }),
        ]),
        [],
      );
    });

    it('fails a 14px mark beside 16px ones', () => {
      assert.deepEqual(
        checksOf([markOf({ label: 'Board' }), markOf({ label: 'Monitoring', size: 14 })]),
        ['every sidebar trailing mark sits in one 16px box'],
      );
    });

    it('fails a count that sits 4px left of the session marks', () => {
      assert.deepEqual(
        checksOf([markOf({ label: 'Board', centerX: 212 }), markOf({ label: 'Pinned row' })]),
        ['every sidebar trailing mark shares one center x'],
      );
    });

    it('fails a mark 2px above the center line of its row', () => {
      assert.deepEqual(checksOf([markOf({ label: 'Pinned row', centerY: 93 })]), [
        'every sidebar trailing mark sits on the center line of its row',
      ]);
    });

    it('skips a scene without the app sidebar', () => {
      assert.deepEqual(checksOf([]), []);
      assert.deepEqual(checksOf(undefined), []);
    });
  });
});

describe('popoverScrollFailures', () => {
  const scrolled = {
    rows: 30,
    scrollers: 1,
    windowHeight: 400,
    surface: { top: 40, bottom: 392 },
    scrollHeight: 960,
    clientHeight: 340,
    fadeBottomAtTop: '12px',
    scrollTop: 620,
    last: { top: 340, bottom: 372 },
    view: { top: 44, bottom: 384 },
    fadeTopAtEnd: '12px',
  };
  const checksOf = (measured) =>
    popoverScrollFailures({ scene: 'popover-long-menu', width: 1024, measured }).map(
      (failure) => failure.check,
    );

  it('passes a menu that scrolls once and brings its last row into view', () => {
    assert.deepEqual(checksOf(scrolled), []);
  });

  it('fails a popover that nests a second scroller', () => {
    assert.deepEqual(checksOf({ ...scrolled, scrollers: 2 }), [
      'the popover has exactly one scroller',
    ]);
  });

  it('fails a popover taller than the window that never scrolls', () => {
    assert.deepEqual(
      checksOf({
        ...scrolled,
        surface: { top: 40, bottom: 1000 },
        clientHeight: 960,
        fadeBottomAtTop: '0px',
        scrollTop: 0,
        fadeTopAtEnd: '0px',
      }),
      [
        'the popover fits inside the 400px window',
        'the rows overflow the popover and scroll',
        'the bottom edge fades before the menu scrolls',
        'reaching the last row scrolls the popover',
        'the top edge fades once the menu scrolled',
      ],
    );
  });

  it('fails a last row left under the bottom edge', () => {
    assert.deepEqual(checksOf({ ...scrolled, last: { top: 380, bottom: 412 } }), [
      'the last row scrolls fully into view',
    ]);
  });

  it('fails a scene that opened no menu', () => {
    assert.deepEqual(checksOf(null), ['the scene opens a menu in a popover']);
  });
});

describe('work surface failures', () => {
  const checks = (failures) => failures.map((failure) => failure.check);

  it('passes a transcript whose names and lines share one left edge', () => {
    const lines = [
      { label: 'line one', name: 273.4, text: 273.4 },
      { label: 'line two', name: 273, text: 273.6 },
    ];
    assert.deepEqual(
      transcriptFailures({ scene: 'fixture', width: 1440, measured: { lines } }),
      [],
    );
  });

  it('fails a speaker name that sits right of its line', () => {
    const lines = [{ label: 'line one', name: 281, text: 273 }];
    assert.deepEqual(
      checks(transcriptFailures({ scene: 'fixture', width: 1440, measured: { lines } })),
      ['every speaker name starts on the left edge of its line'],
    );
  });

  it('fails a transcript that measured nothing', () => {
    assert.deepEqual(
      checks(transcriptFailures({ scene: 'fixture', width: 1440, measured: { lines: [] } })),
      ['a transcript with lines is on screen'],
    );
  });

  const pen = (overrides = {}) => ({
    width: 420,
    left: 763,
    right: 1183,
    viewport: 1280,
    clipped: [],
    inputClipped: [],
    ...overrides,
  });

  it('passes a pen capture of its own width with nothing clipped', () => {
    assert.deepEqual(penFailures({ scene: 'fixture', width: 1280, measured: pen() }), []);
  });

  it('fails the pen capture pinned to the width of the pen button', () => {
    assert.deepEqual(
      checks(
        penFailures({
          scene: 'fixture',
          width: 1440,
          measured: pen({ width: 170, clipped: ['Saves'], inputClipped: ['Jot a todo'] }),
        }),
      ),
      ['the pen capture is at least 400 pixels wide', 'no text of the pen capture is clipped'],
    );
  });

  it('fails a pen capture that touches the window edge', () => {
    assert.deepEqual(
      checks(
        penFailures({ scene: 'fixture', width: 1280, measured: pen({ left: 800, right: 1275 }) }),
      ),
      ['the pen capture keeps 12 pixels from the window edge'],
    );
  });

  const block = (overrides = {}) => ({
    label: 'Acme onboarding',
    top: 318,
    bottom: 368,
    left: 527,
    right: 657,
    isCut: false,
    cutTimes: [],
    ...overrides,
  });

  const week = ({ blocks = [block()], chips = [] } = {}) => ({
    days: [{ label: 'Tue 1 Dec', left: 525, right: 692, blocks, chips }],
  });

  it('passes a week whose blocks keep their content and whose chip sits beside the first block', () => {
    const chips = [{ top: 318, bottom: 342, left: 660, right: 690 }];
    assert.deepEqual(
      weekFailures({ scene: 'fixture', width: 1440, measured: week({ chips }) }),
      [],
    );
  });

  it('fails a block that cuts its content and a time that is clipped', () => {
    const blocks = [block({ isCut: true, cutTimes: ['10:00'] })];
    assert.deepEqual(
      checks(weekFailures({ scene: 'fixture', width: 1440, measured: week({ blocks }) })),
      ['no block cuts its own content at the bottom', 'a shown time is never clipped'],
    );
  });

  it('fails a chip that floats below its block or over it', () => {
    const below = [{ top: 380, bottom: 404, left: 660, right: 690 }];
    const over = [{ top: 318, bottom: 342, left: 600, right: 630 }];
    for (const chips of [below, over]) {
      assert.deepEqual(
        checks(weekFailures({ scene: 'fixture', width: 1440, measured: week({ chips }) })),
        ['a plus chip sits in its day, beside a block and on its top line'],
      );
    }
  });

  it('routes each kind to its own check', () => {
    assert.deepEqual(
      checks(workSurfaceFailures({ scene: 'fixture', width: 1440, kind: 'pen', measured: null })),
      ['the pen capture is open'],
    );
    assert.deepEqual(
      checks(workSurfaceFailures({ scene: 'fixture', width: 1440, kind: 'week', measured: null })),
      ['a week with blocks is on screen'],
    );
  });
});
