import { isShortName } from './isShortName';
import { openedNameOf } from './openedNameOf';

type Params = {
  readonly path: string;
};

export const isPlainRelativePath = ({ path }: Params): boolean => {
  const segments = path.replaceAll('\\', '/').split('/');
  return (
    segments[0] !== '' &&
    segments.every(
      (segment) =>
        segment === '.' ||
        (segment !== '..' &&
          openedNameOf({ name: segment }) === segment &&
          !isShortName({ name: segment })),
    )
  );
};
