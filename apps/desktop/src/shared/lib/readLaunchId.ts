import { invokeCommand } from './invokeCommand';
import { knownLaunch } from './knownLaunch';

export const readLaunchId = async (): Promise<string | null> => {
  if (knownLaunch.launchId !== null) {
    return knownLaunch.launchId;
  }
  const launchId = await invokeCommand<string>('turn_launch_id').catch((error: unknown) => {
    console.warn('read the app launch id failed', error);
    return null;
  });
  if (typeof launchId === 'string' && launchId !== '') {
    knownLaunch.launchId = launchId;
  }
  return knownLaunch.launchId;
};
