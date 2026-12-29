import { firstReply } from './parts/firstReply.mjs';
import { firstStart } from './parts/firstStart.mjs';
import { installIt } from './parts/installIt.mjs';
import { secondStart } from './parts/secondStart.mjs';
import { uninstallIt } from './parts/uninstallIt.mjs';
import { useTerminal } from './parts/useTerminal.mjs';

export const PARTS = [
  { name: 'install', run: installIt, limitMs: 240_000, isNeeded: true },
  { name: 'first-start', run: firstStart, limitMs: 180_000, isNeeded: true },
  { name: 'second-start', run: secondStart, limitMs: 180_000, isNeeded: true },
  { name: 'first-reply', run: firstReply, limitMs: 240_000, isNeeded: true },
  { name: 'terminal', run: useTerminal, limitMs: 180_000 },
  { name: 'uninstall', run: uninstallIt, limitMs: 240_000 },
];
