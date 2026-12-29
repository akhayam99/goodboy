#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { agentProgramOf } from './windows-app/agentProgramOf.mjs';
import { factsOf } from './windows-app/factsOf.mjs';
import { installationOf } from './windows-app/installationOf.mjs';
import { picturesIn } from './windows-app/picturesIn.mjs';
import { startApp } from './windows-app/startApp.mjs';
import { treeOf } from './windows-app/treeOf.mjs';
import { waitFor } from './windows-app/waitFor.mjs';

const NAME = 'Goodboy';
const DATA = join(homedir(), '.goodboy');
const USAGE = 'usage: node scripts/windows-app.mjs --installer <its folder> --pictures <folder>';
const RUNNER_ONLY =
  'windows-app installs and removes the real app, so it runs on a Windows runner of GitHub only';
const INSTALL_MS = 180_000;
const DRAWN_MS = 60_000;
const END_MS = 20_000;
const TEXT_LIMIT = 2_000;
const SETUP = `document.querySelector('[role="dialog"][aria-label="Goodboy setup"]') !== null`;
const PROCESSES = `Get-CimInstance Win32_Process | ForEach-Object {
  [pscustomobject]@{ id = $_.ProcessId; parent = $_.ParentProcessId; name = $_.Name }
}`;
const WINDOWS = `Get-Process | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object {
  [pscustomobject]@{ id = $_.Id; name = $_.ProcessName; title = $_.MainWindowTitle }
}`;
const CLOSE = '(Get-Process -Id $env:APP_ID).CloseMainWindow()';
const NATIVE = `Add-Type -Namespace Goodboy -Name Native -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int how);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr window);
'@
$window = (Get-Process -Id $env:APP_ID).MainWindowHandle`;
const MINIMIZE = `& { ${NATIVE}
  [Goodboy.Native]::ShowWindow($window, 6) | Out-Null
  [Goodboy.Native]::IsIconic($window) }`;
const IS_MINIMIZED = `& { ${NATIVE}
  [Goodboy.Native]::IsIconic($window) }`;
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
const RELOAD_MS = 3_000;

const argumentOf = ({ name }) => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};

const check = ({ isTrue, problem }) => {
  if (!isTrue) {
    throw new Error(problem);
  }
};

const listed = ({ processes }) => processes.map(({ id, name }) => `${name} ${id}`).join(', ');

const install = ({ setup }) => {
  execFileSync(setup, ['/S'], { timeout: INSTALL_MS });
  const installed = installationOf({ name: NAME });
  check({ isTrue: installed !== null, problem: 'the system lists no installed app' });
  check({ isTrue: installed.isForOnePerson, problem: 'the app is not installed for one person' });
  check({ isTrue: installed.app !== null, problem: `no app in ${installed.files.join(', ')}` });
  return installed;
};

const checkAgentProgram = ({ installed }) => {
  const program = agentProgramOf({ folder: installed.folder });
  check({ isTrue: program !== null, problem: 'the program agents call is not installed' });
  const { files, name, version, help } = program;
  check({ isTrue: files.length === 1, problem: `beside that program: ${files.join(', ')}` });
  check({
    isTrue: name === NAME && version === installed.version,
    problem: `that program says it is ${name} ${version}`,
  });
  check({ isTrue: help.includes('goodboy query linear'), problem: `its help says: ${help}` });
};

const open = async ({ installed, stage, name }) => {
  stage.app = await startApp({ app: installed.app, pageData: join(stage.root, 'page') });
  await waitFor({
    step: 'draw the setup',
    find: () => stage.app.page.read({ expression: SETUP }),
    timeoutMs: DRAWN_MS,
  });
  await stage.pictures.ofPage({ page: stage.app.page, name });
  stage.pictures.ofScreen({ name });
};

const checkWindows = ({ app, before }) => {
  const known = new Set(before.map(({ id }) => id));
  const opened = factsOf({ script: WINDOWS }).filter(({ id }) => !known.has(id));
  const others = opened.filter(({ id }) => id !== app.id);
  check({ isTrue: opened.some(({ id }) => id === app.id), problem: 'the app shows no window' });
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

const startTwice = async ({ installed, app }) => {
  const env = { APP_ID: String(app.id) };
  check({ isTrue: factsOf({ script: MINIMIZE, env })[0], problem: 'the window did not minimize' });
  execFileSync(installed.app, [], { timeout: END_MS, stdio: 'ignore' });
  await waitFor({
    step: 'bring the first window back',
    find: () => factsOf({ script: IS_MINIMIZED, env })[0] === false,
    timeoutMs: END_MS,
  });
  const name = basename(installed.app).toLowerCase();
  const running = factsOf({ script: PROCESSES }).filter((one) => one.name.toLowerCase() === name);
  check({
    isTrue: running.length === 1 && running[0].id === app.id,
    problem: `after a second start: ${listed({ processes: running })}`,
  });
};

const closeByWindow = async ({ app }) => {
  const tree = treeOf({ processes: factsOf({ script: PROCESSES }), root: app.id });
  factsOf({ script: CLOSE, env: { APP_ID: String(app.id) } });
  await waitFor({
    step: 'end after its window is closed',
    find: () => {
      const alive = new Set(factsOf({ script: PROCESSES }).map(({ id }) => id));
      const left = tree.filter(({ id }) => alive.has(id));
      check({ isTrue: left.length === 0, problem: listed({ processes: left }) });
      return true;
    },
    timeoutMs: END_MS,
  });
  app.page.close();
};

const databases = () =>
  existsSync(DATA) ? readdirSync(DATA).filter((file) => file.endsWith('.db')) : [];

const uninstall = async ({ installed }) => {
  const before = databases();
  check({ isTrue: before.length > 0, problem: 'the app made no database' });
  execFileSync(installed.uninstaller, ['/S'], { timeout: INSTALL_MS });
  await waitFor({
    step: 'remove the program',
    find: () => !existsSync(installed.folder) && installationOf({ name: NAME }) === null,
    timeoutMs: INSTALL_MS,
  });
  check({
    isTrue: databases().join() === before.join(),
    problem: 'the data of the person went away with the program',
  });
};

const say = ({ done }) => process.stdout.write(`ok ${done}\n`);

const walk = async ({ setup, stage }) => {
  const before = factsOf({ script: WINDOWS });
  const installed = install({ setup });
  say({ done: `installed for one person: ${installed.version}, ${installed.files.join(', ')}` });
  checkAgentProgram({ installed });
  say({ done: 'the program agents call has our name and version, and answers' });
  await open({ installed, stage, name: '01-first-start' });
  checkWindows({ app: stage.app, before });
  say({ done: 'the first start draws the setup, in one window' });
  await checkBrowserKeys({ app: stage.app });
  say({ done: 'F5 goes to the page and loads nothing again' });
  await closeByWindow({ app: stage.app });
  say({ done: 'closing the window ends every process' });
  await open({ installed, stage, name: '02-second-start' });
  await startTwice({ installed, app: stage.app });
  say({ done: 'a start while it is open shows the open window and ends' });
  await closeByWindow({ app: stage.app });
  stage.app = null;
  say({ done: 'it starts again' });
  await uninstall({ installed });
  say({ done: 'uninstalled, and the data of the person is still there' });
};

const explain = async ({ stage }) => {
  const notes = join(DATA, 'boot-breadcrumbs.log');
  process.stderr.write(existsSync(notes) ? readFileSync(notes, 'utf8') : 'no boot notes\n');
  stage.pictures.ofScreen({ name: 'failure' });
  if (stage.app === null) {
    return;
  }
  const processes = treeOf({ processes: factsOf({ script: PROCESSES }), root: stage.app.id });
  process.stderr.write(`processes: ${listed({ processes })}\n`);
  await stage.pictures.ofPage({ page: stage.app.page, name: 'failure' });
  const text = await stage.app.page.read({ expression: 'document.body.innerText' });
  process.stderr.write(`${text.slice(0, TEXT_LIMIT)}\n`);
};

const run = async ({ installers, pictures }) => {
  const setup = readdirSync(installers).find((file) => file.endsWith('-setup.exe'));
  if (setup === undefined) {
    process.stderr.write(`no installer in ${installers}\n`);
    return 1;
  }
  mkdirSync(pictures, { recursive: true });
  const stage = {
    root: mkdtempSync(join(tmpdir(), 'goodboy-app-')),
    pictures: picturesIn({ folder: resolve(pictures) }),
    app: null,
  };
  try {
    await walk({ setup: join(resolve(installers), setup), stage });
    return 0;
  } catch (error) {
    process.stderr.write(`failed: ${error.message}\n`);
    await explain({ stage }).catch((reason) => process.stderr.write(`${reason.message}\n`));
    stage.app?.kill();
    return 1;
  }
};

const main = async () => {
  const installers = argumentOf({ name: '--installer' });
  const pictures = argumentOf({ name: '--pictures' });
  if (installers === undefined || pictures === undefined) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  if (process.platform !== 'win32' || process.env.GITHUB_ACTIONS !== 'true') {
    process.stderr.write(`${RUNNER_ONLY}\n`);
    return 2;
  }
  return run({ installers, pictures });
};

process.exit(await main());
