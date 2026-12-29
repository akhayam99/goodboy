import { closeApp } from '../closeApp.mjs';
import { openApp } from '../openApp.mjs';

const DRAWN_MS = 60_000;
const SESSION = /^Explain the entry format of ledger-core/;

export const startAgain = async ({ stage }) => {
  if (stage.app !== null) {
    await closeApp({ stage });
  }
  await openApp({ stage });
  await stage.app.hands.press({ name: SESSION, timeoutMs: DRAWN_MS });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '12-after-the-kill' });
  await closeApp({ stage });
  await openApp({ stage });
  await stage.app.hands.press({ name: SESSION, timeoutMs: DRAWN_MS });
  await stage.pictures.ofBoth({ page: stage.app.page, name: '13-after-a-close' });
  return 'the session is there after a hard kill, and after its window was closed';
};
