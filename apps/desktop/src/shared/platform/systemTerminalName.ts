import { isWindows } from './isWindows';

export const systemTerminalName = (): 'PowerShell' | 'Terminal.app' =>
  isWindows() ? 'PowerShell' : 'Terminal.app';
