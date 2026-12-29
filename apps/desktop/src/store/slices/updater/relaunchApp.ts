import { relaunchWithResume } from './relaunchWithResume';

export const relaunchApp = () => {
  return async (): Promise<void> => {
    await relaunchWithResume({ reason: 'restart' });
  };
};
