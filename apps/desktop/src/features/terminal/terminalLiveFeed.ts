import { createTerminalLiveFeed } from './createTerminalLiveFeed';
import { invokeTerminalListLive } from './terminal';

const POLL_MS = 2000;

export const terminalLiveFeed = createTerminalLiveFeed({
  request: invokeTerminalListLive,
  everyMs: POLL_MS,
});
