import { check } from '../check.mjs';
import { factsOf } from '../factsOf.mjs';
import { listed } from '../listed.mjs';
import { openApp } from '../openApp.mjs';
import { waitFor } from '../waitFor.mjs';
import { windowsNow } from '../windowsNow.mjs';

const DRAWN_MS = 60_000;
const RELOAD_MS = 3_000;
const PRESS_F5 = `& {
  $shell = New-Object -ComObject WScript.Shell
  $isInFront = $shell.AppActivate([int]$env:APP_ID)
  Start-Sleep -Milliseconds 500
  $shell.SendKeys('{F5}')
  $isInFront
}`;
const NOTE_KEYS = `window.goodboyKeys = [];
  addEventListener('keydown', ({ key }) => window.goodboyKeys.push(key), true)`;
const HAS_F5 = `window.goodboyKeys?.includes('F5') === true`;

const checkWindows = ({ stage }) => {
  const known = new Set(stage.windowsBefore.map(({ id }) => id));
  const opened = windowsNow().filter(({ id }) => !known.has(id));
  const others = opened.filter(({ id }) => id !== stage.app.id);
  check({
    isTrue: opened.some(({ id }) => id === stage.app.id),
    problem: 'the app shows no window',
  });
  check({
    isTrue: others.length === 0,
    problem: `other windows: ${listed({ processes: others })}`,
  });
};

const checkBrowserKeys = async ({ app }) => {
  await app.page.read({ expression: NOTE_KEYS });
  factsOf({ script: PRESS_F5, env: { APP_ID: String(app.id) } });
  await waitFor({
    step: 'give F5 to the page',
    find: () => app.page.read({ expression: HAS_F5 }),
    timeoutMs: DRAWN_MS,
  });
  await new Promise((done) => setTimeout(done, RELOAD_MS));
  check({
    isTrue: await app.page.read({ expression: HAS_F5 }),
    problem: 'F5 loaded the page again',
  });
};

export const firstStart = async ({ stage }) => {
  await openApp({ stage });
  await stage.app.hands.find({ role: 'dialog', name: /^Goodboy setup$/, timeoutMs: DRAWN_MS });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '01-first-start' });
  checkWindows({ stage });
  await checkBrowserKeys({ app: stage.app });
  return 'the setup is drawn in one window, and F5 loads nothing again';
};
