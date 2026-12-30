import { isWindows } from './isWindows';

export const filesPlace = (): 'Finder' | 'its folder' => (isWindows() ? 'its folder' : 'Finder');
