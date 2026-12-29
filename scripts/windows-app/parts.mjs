import { firstReply } from './parts/firstReply.mjs';
import { firstStart } from './parts/firstStart.mjs';
import { installIt } from './parts/installIt.mjs';
import { secondStart } from './parts/secondStart.mjs';
import { uninstallIt } from './parts/uninstallIt.mjs';

export const PARTS = [
  { name: 'install', run: installIt, limitMs: 240_000 },
  { name: 'first-start', run: firstStart, limitMs: 180_000 },
  { name: 'second-start', run: secondStart, limitMs: 180_000 },
  { name: 'first-reply', run: firstReply, limitMs: 240_000 },
  { name: 'uninstall', run: uninstallIt, limitMs: 240_000 },
];
