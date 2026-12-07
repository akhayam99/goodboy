import { currentPlatform } from '../../../shared/platform';

const MAC_INSTALL_COMMAND = 'brew install gh';
const WINDOWS_INSTALL_COMMAND = 'winget install --id GitHub.cli';

export const installCommandOf = (): string | null => {
  const platform = currentPlatform();
  if (platform === 'darwin') {
    return MAC_INSTALL_COMMAND;
  }
  return platform === 'win32' ? WINDOWS_INSTALL_COMMAND : null;
};
