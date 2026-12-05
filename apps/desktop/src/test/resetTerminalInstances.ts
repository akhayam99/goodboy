import { afterEach } from 'vitest';
import { terminalInstanceCache } from '../shared/components/GenericTerminalPanel/terminalInstanceCache';

afterEach(() => {
  terminalInstanceCache.disposeAll();
});
