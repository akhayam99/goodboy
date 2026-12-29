import { isWindows } from './isWindows';

export const computerWord = (): 'Mac' | 'PC' => (isWindows() ? 'PC' : 'Mac');
