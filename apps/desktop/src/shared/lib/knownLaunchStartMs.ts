import { knownLaunch } from './knownLaunch';

const LAUNCH_ID_PATTERN = /^(\d{10,})-\d+$/;

export const knownLaunchStartMs = (): number | null => {
  const match = LAUNCH_ID_PATTERN.exec(knownLaunch.launchId ?? '');
  return match === null ? null : Number(match[1]);
};
