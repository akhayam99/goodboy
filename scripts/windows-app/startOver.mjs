import { openApp } from './openApp.mjs';
import { openSession } from './openSession.mjs';
import { processesNow } from './processesNow.mjs';
import { treeOf } from './treeOf.mjs';
import { waitGone } from './waitGone.mjs';

const GONE_MS = 20_000;

export const startOver = async ({ stage }) => {
  if (stage.app !== null) {
    const { app } = stage;
    const ids = treeOf({ processes: processesNow(), root: app.id }).map(({ id }) => id);
    app.kill();
    await waitGone({ step: 'end the app of the failed part', ids, timeoutMs: GONE_MS });
    app.page.close();
    stage.app = null;
  }
  await openApp({ stage });
  await openSession({ stage });
};
