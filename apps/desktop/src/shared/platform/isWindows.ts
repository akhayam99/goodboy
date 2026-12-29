import { currentPlatform } from './index';

export const isWindows = (): boolean => currentPlatform() === 'win32';
