import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { check } from '../check.mjs';
import { closeApp } from '../closeApp.mjs';
import { factsOf } from '../factsOf.mjs';
import { listed } from '../listed.mjs';
import { openApp } from '../openApp.mjs';
import { processesNow } from '../processesNow.mjs';
import { waitFor } from '../waitFor.mjs';

const DRAWN_MS = 60_000;
const END_MS = 20_000;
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

export const secondStart = async ({ stage }) => {
  await closeApp({ stage });
  await openApp({ stage });
  await stage.app.hands.find({ role: 'dialog', name: /^Goodboy setup$/, timeoutMs: DRAWN_MS });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '02-second-start' });
  const { installed, app } = stage;
  const env = { APP_ID: String(app.id) };
  check({ isTrue: factsOf({ script: MINIMIZE, env })[0], problem: 'the window did not minimize' });
  execFileSync(installed.app, [], { timeout: END_MS, stdio: 'ignore' });
  await waitFor({
    step: 'bring the first window back',
    find: () => factsOf({ script: IS_MINIMIZED, env })[0] === false,
    timeoutMs: END_MS,
  });
  const name = basename(installed.app).toLowerCase();
  const running = processesNow().filter((one) => one.name.toLowerCase() === name);
  check({
    isTrue: running.length === 1 && running[0].id === app.id,
    problem: `after a second start: ${listed({ processes: running })}`,
  });
  return 'its window ends every process, it starts again, and one copy runs at a time';
};
