import type { UnlistenFn } from '@tauri-apps/api/event';
import { listenPairingRequests } from './listenPairingRequests';

export const startCompanionBridge = async (): Promise<UnlistenFn> => {
  const [{ listenBridgeCommands }, { startCompanionProjections }] = await Promise.all([
    import('./commandExecutor'),
    import('./projections/startCompanionProjections'),
  ]);
  const [stopCommands, stopProjections, stopPairing] = await Promise.all([
    listenBridgeCommands(),
    startCompanionProjections(),
    listenPairingRequests(),
  ]);
  return () => {
    stopCommands();
    stopProjections();
    stopPairing();
  };
};
