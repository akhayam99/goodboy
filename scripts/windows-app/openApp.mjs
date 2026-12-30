import { join } from 'node:path';
import { handsOn } from './handsOn.mjs';
import { startApp } from './startApp.mjs';

export const openApp = async ({ stage }) => {
  const app = await startApp({ app: stage.installed.app, pageData: join(stage.root, 'page') });
  stage.app = { ...app, hands: handsOn({ page: app.page }) };
};
