import { spawnSync } from 'node:child_process';
import { check } from '../check.mjs';
import { installationOf } from '../installationOf.mjs';
import { openApp } from '../openApp.mjs';
import { openSession } from '../openSession.mjs';
import { processesNow } from '../processesNow.mjs';
import { treeOf } from '../treeOf.mjs';
import { waitGone } from '../waitGone.mjs';

const NAME = 'Goodboy';
const INSTALL_MS = 180_000;
const GONE_MS = 10_000;

export const installAgain = async ({ stage }) => {
  if (stage.app === null) {
    await openApp({ stage });
    await openSession({ stage });
    await stage.pictures.ofBoth({ page: stage.app.page, name: '16-after-the-kill' });
  }
  const { app } = stage;
  const tree = treeOf({ processes: processesNow(), root: app.id }).map(({ id }) => id);
  const { status } = spawnSync(stage.setup, ['/S'], { timeout: INSTALL_MS });
  check({ isTrue: status === 0, problem: `the installer ended with ${status}` });
  await waitGone({ step: 'close the app before its files change', ids: tree, timeoutMs: GONE_MS });
  app.page.close();
  stage.app = null;
  const installed = installationOf({ name: NAME });
  check({
    isTrue: installed?.app === stage.installed.app,
    problem: `after the second install: ${JSON.stringify(installed)}`,
  });
  await openApp({ stage });
  await openSession({ stage });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '17-after-an-install' });
  return 'an install over the running app closes it, and it starts again with its session';
};
