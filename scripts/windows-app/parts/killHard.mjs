import { askInNewSession } from '../askInNewSession.mjs';
import { processesNow } from '../processesNow.mjs';
import { startThree } from '../startThree.mjs';
import { treeOf } from '../treeOf.mjs';
import { waitGone } from '../waitGone.mjs';

const GONE_MS = 10_000;

export const killHard = async ({ stage }) => {
  const { app } = stage;
  const ids = await startThree({ stage, ask: askInNewSession });
  const tree = treeOf({ processes: processesNow(), root: app.id }).map(({ id }) => id);
  process.kill(app.id, 'SIGKILL');
  await waitGone({
    step: 'end what the killed app had started',
    ids: [...new Set([...tree, ...ids])],
    timeoutMs: GONE_MS,
  });
  app.page.close();
  stage.app = null;
  return `the app was killed, and its ${tree.length} processes are gone`;
};
