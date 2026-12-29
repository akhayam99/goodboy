import { askReaderOf } from '@goodboy/core/permissions';
import { isWindows } from './isWindows';

export const askReader = (): ReturnType<typeof askReaderOf> =>
  askReaderOf({ isWindows: isWindows() });
