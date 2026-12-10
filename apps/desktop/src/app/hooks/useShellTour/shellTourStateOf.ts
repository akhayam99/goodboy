import { isNewerRelease } from '../../../features/changelog/isNewerRelease';

export const SHELL_TOUR_FIRST_RELEASE = '0.57.0';

export type ShellTourState = 'due' | 'seen';

type Params = {
  readonly stored: string | undefined;
  readonly seenVersion: string | null;
};

export const shellTourStateOf = ({ stored, seenVersion }: Params): ShellTourState | null => {
  if (stored === 'due' || stored === 'seen') {
    return null;
  }
  if (seenVersion === null) {
    return 'seen';
  }
  return isNewerRelease({ tag: SHELL_TOUR_FIRST_RELEASE, installed: seenVersion }) ? 'due' : 'seen';
};
