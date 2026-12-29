import { isWindows } from '../../../../shared/platform/isWindows';

export const microsoftHelp = (): string =>
  isWindows()
    ? "This mailbox can't be read on Windows yet."
    : 'On a Mac, add it to the Mail app and use that.';
