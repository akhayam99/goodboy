import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { check } from '../check.mjs';
import { closeApp } from '../closeApp.mjs';
import { DATA_FOLDER } from '../dataFolder.mjs';
import { installationOf } from '../installationOf.mjs';
import { waitFor } from '../waitFor.mjs';

const NAME = 'Goodboy';
const UNINSTALL_MS = 180_000;

const databases = () =>
  existsSync(DATA_FOLDER) ? readdirSync(DATA_FOLDER).filter((file) => file.endsWith('.db')) : [];

export const uninstallIt = async ({ stage }) => {
  if (stage.app !== null) {
    await closeApp({ stage });
  }
  const { installed } = stage;
  const before = databases();
  check({ isTrue: before.length > 0, problem: 'the app made no database' });
  execFileSync(installed.uninstaller, ['/S'], { timeout: UNINSTALL_MS });
  await waitFor({
    step: 'remove the program',
    find: () => !existsSync(installed.folder) && installationOf({ name: NAME }) === null,
    timeoutMs: UNINSTALL_MS,
  });
  check({
    isTrue: databases().join() === before.join(),
    problem: 'the data of the person went away with the program',
  });
  return 'the program is gone, and the data of the person is still there';
};
