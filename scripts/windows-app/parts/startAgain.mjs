import { closeApp } from '../closeApp.mjs';
import { openApp } from '../openApp.mjs';
import { openSession } from '../openSession.mjs';

export const startAgain = async ({ stage }) => {
  if (stage.app !== null) {
    await closeApp({ stage });
  }
  await openApp({ stage });
  await openSession({ stage });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '12-after-the-kill' });
  await closeApp({ stage });
  await openApp({ stage });
  await openSession({ stage });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '13-after-a-close' });
  return 'the session is there after a hard kill, and after its window was closed';
};
