import { isOffered } from '../../../shared/platform/isOffered';

export const DOCK_TOOLS: ReadonlyArray<string> = [
  'terminal',
  ...(isOffered({ thing: 'browserPane' }) ? ['browser'] : []),
  ...(isOffered({ thing: 'monitoring' }) ? ['monitoring'] : []),
  'ask',
  'assistant',
];
