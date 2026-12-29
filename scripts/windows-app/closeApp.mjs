import { factsOf } from './factsOf.mjs';
import { processesNow } from './processesNow.mjs';
import { treeOf } from './treeOf.mjs';
import { waitGone } from './waitGone.mjs';

const CLOSE = '(Get-Process -Id $env:APP_ID).CloseMainWindow()';
const END_MS = 20_000;

export const closeApp = async ({ stage }) => {
  const { app } = stage;
  const tree = treeOf({ processes: processesNow(), root: app.id });
  factsOf({ script: CLOSE, env: { APP_ID: String(app.id) } });
  await waitGone({
    step: 'end after its window is closed',
    ids: tree.map(({ id }) => id),
    timeoutMs: END_MS,
  });
  app.page.close();
  stage.app = null;
};
