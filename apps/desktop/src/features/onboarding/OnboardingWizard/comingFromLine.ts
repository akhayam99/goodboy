import { isWindows } from '../../../shared/platform/isWindows';

export const comingFromLine = (): string =>
  isWindows() ? 'Coming from another computer?' : 'Coming from another Mac?';
