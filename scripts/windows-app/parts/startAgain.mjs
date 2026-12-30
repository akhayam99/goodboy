import { closeApp } from '../closeApp.mjs';
import { openApp } from '../openApp.mjs';
import { openSession } from '../openSession.mjs';

export const startAgain = async ({ stage }) => {
  await closeApp({ stage });
  await openApp({ stage });
  await openSession({ stage });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '12-after-a-close' });
  return 'its window ends every process, and the session is there at the next start';
};
