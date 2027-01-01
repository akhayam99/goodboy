import { allowOnce } from './parts/allowOnce.mjs';
import { bothThemes } from './parts/bothThemes.mjs';
import { firstReply } from './parts/firstReply.mjs';
import { firstStart } from './parts/firstStart.mjs';
import { installAgain } from './parts/installAgain.mjs';
import { installIt } from './parts/installIt.mjs';
import { killHard } from './parts/killHard.mjs';
import { removeHeld } from './parts/removeHeld.mjs';
import { secondStart } from './parts/secondStart.mjs';
import { startAgain } from './parts/startAgain.mjs';
import { stopTree } from './parts/stopTree.mjs';
import { uninstallIt } from './parts/uninstallIt.mjs';
import { useTerminal } from './parts/useTerminal.mjs';
import { workInFolder } from './parts/workInFolder.mjs';

export const PARTS = [
  { name: 'install', run: installIt, limitMs: 240_000, isNeeded: true },
  { name: 'first-start', run: firstStart, limitMs: 180_000, isNeeded: true },
  { name: 'second-start', run: secondStart, limitMs: 180_000, isNeeded: true },
  { name: 'first-reply', run: firstReply, limitMs: 240_000, isNeeded: true },
  { name: 'allow-once', run: allowOnce, limitMs: 240_000 },
  { name: 'stop', run: stopTree, limitMs: 180_000 },
  { name: 'terminal', run: useTerminal, limitMs: 180_000 },
  { name: 'start-again', run: startAgain, limitMs: 180_000 },
  { name: 'themes', run: bothThemes, limitMs: 60_000 },
  { name: 'folder-in-use', run: removeHeld, limitMs: 240_000 },
  { name: 'kill-hard', run: killHard, limitMs: 180_000 },
  { name: 'install-again', run: installAgain, limitMs: 240_000 },
  { name: 'no-remote', run: workInFolder, limitMs: 180_000 },
  { name: 'uninstall', run: uninstallIt, limitMs: 240_000 },
];
